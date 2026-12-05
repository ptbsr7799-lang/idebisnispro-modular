import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import sanitizeHtml from "sanitize-html";
import { prisma } from "@/modules/database/server/prisma";
import { SESSION_COOKIE, verifySessionToken } from "@/modules/authentication/server/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ slug: string }> };

async function getBook(slug: string) {
  return prisma.ebook.findUnique({
    where: { slug },
    select: {
      id: true, title: true, reviewsEnabled: true,
      showRating: true,
      showTestimonials: true,
    },
  });
}

export async function GET(_request: NextRequest, context: RouteContext) {
  try {
    const { slug } = await context.params;
    const ebook = await getBook(slug);
    if (!ebook) {
      return NextResponse.json({ success: false, message: "Ebook tidak ditemukan." }, { status: 404 });
    }

    const [reviews, aggregate, session] = await Promise.all([
      prisma.ebookReview.findMany({
        where: { ebookId: ebook.id, status: "APPROVED" },
        orderBy: { createdAt: "desc" },
        take: 50,
        select: {
          id: true, rating: true, content: true, createdAt: true,
          user: { select: { name: true } },
        },
      }),
      prisma.ebookReview.aggregate({
        where: { ebookId: ebook.id, status: "APPROVED" },
        _avg: { rating: true },
        _count: { _all: true },
      }),
      Promise.resolve(verifySessionToken(_request.cookies.get(SESSION_COOKIE)?.value)),
    ]);

    let canReview = false;
    let myReview = null;
    if (session?.userId) {
      const [purchase, existing] = await Promise.all([
        prisma.orderItem.findFirst({
          where: { ebookId: ebook.id, order: { userId: session.userId, status: "PAID" } },
          select: { id: true },
        }),
        prisma.ebookReview.findUnique({
          where: { ebookId_userId: { ebookId: ebook.id, userId: session.userId } },
          select: { rating: true, content: true, status: true },
        }),
      ]);
      canReview = Boolean(purchase) && ebook.reviewsEnabled;
      myReview = existing;
    }

    return NextResponse.json({
      success: true,
      data: {
        reviews,
        canReview,
        myReview,
        reviewsEnabled: ebook.reviewsEnabled,
        showRating: ebook.showRating,
        showTestimonials: ebook.showTestimonials,
        averageRating: Number(aggregate._avg.rating || 0),
        ratingCount: aggregate._count._all,
      },
    });
  } catch (error) {
    console.error("Gagal memuat ulasan ebook:", error);
    return NextResponse.json({ success: false, message: "Ulasan ebook gagal dimuat." }, { status: 500 });
  }
}

export async function POST(request: NextRequest, context: RouteContext) {
  try {
    const session = verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value);
    if (!session) {
      return NextResponse.json({ success: false, message: "Silakan login terlebih dahulu." }, { status: 401 });
    }

    const { slug } = await context.params;
    const ebook = await getBook(slug);
    if (!ebook) {
      return NextResponse.json({ success: false, message: "Ebook tidak ditemukan." }, { status: 404 });
    }
    if (!ebook.reviewsEnabled) {
      return NextResponse.json({ success: false, message: "Ulasan untuk ebook ini sedang ditutup admin." }, { status: 403 });
    }

    const body = await request.json().catch(() => null);
    const rating = Number(body?.rating);
    const content = typeof body?.content === "string"
      ? sanitizeHtml(body.content, { allowedTags: [], allowedAttributes: {} }).trim()
      : "";

    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return NextResponse.json({ success: false, message: "Pilih rating antara 1 sampai 5 bintang." }, { status: 400 });
    }
    if (content.length < 10 || content.length > 1500) {
      return NextResponse.json({ success: false, message: "Testimonial harus 10–1.500 karakter." }, { status: 400 });
    }

    const purchase = await prisma.orderItem.findFirst({
      where: { ebookId: ebook.id, order: { userId: session.userId, status: "PAID" } },
      select: { id: true },
    });
    if (!purchase) {
      return NextResponse.json({ success: false, message: "Rating dan testimonial hanya tersedia bagi pembeli yang transaksinya sudah lunas." }, { status: 403 });
    }

    const review = await prisma.ebookReview.upsert({
      where: { ebookId_userId: { ebookId: ebook.id, userId: session.userId } },
      create: {
        id: randomUUID(), ebookId: ebook.id, userId: session.userId,
        rating, content, status: "PENDING",
      },
      update: {
        rating, content, status: "PENDING",
        moderatedAt: null, moderatedById: null,
      },
      select: { id: true, status: true },
    });

    return NextResponse.json({
      success: true,
      status: review.status,
      message: "Terima kasih. Rating dan testimonial Anda dikirim ke admin untuk diperiksa sebelum ditampilkan.",
    });
  } catch (error) {
    console.error("Gagal mengirim testimonial ebook:", error);
    return NextResponse.json({ success: false, message: "Testimonial gagal dikirim." }, { status: 500 });
  }
}
