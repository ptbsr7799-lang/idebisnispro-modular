import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/modules/database/server/prisma";
import { SESSION_COOKIE, verifySessionToken } from "@/modules/authentication/server/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function getAdmin(request: NextRequest) {
  const session = verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value);
  if (!session) return { response: NextResponse.json({ success: false, message: "Silakan login sebagai admin." }, { status: 401 }) };
  const admin = await prisma.user.findUnique({ where: { id: session.userId }, select: { id: true, role: true } });
  if (!admin || admin.role !== "ADMIN") return { response: NextResponse.json({ success: false, message: "Akses khusus admin." }, { status: 403 }) };
  return { admin };
}

export async function GET(request: NextRequest) {
  try {
    const access = await getAdmin(request);
    if ("response" in access) return access.response;
    const status = request.nextUrl.searchParams.get("status") || "ALL";
    const where = status === "ALL" ? {} : { status: status as "PENDING" | "APPROVED" | "HIDDEN" };
    const [reviews, ebooks, counts] = await Promise.all([
      prisma.ebookReview.findMany({
        where,
        include: {
          ebook: { select: { id: true, title: true, slug: true } },
          user: { select: { id: true, name: true, email: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 200,
      }),
      prisma.ebook.findMany({
        select: {
          id: true, title: true, showViews: true, showSales: true,
          showRating: true, showTestimonials: true, reviewsEnabled: true,
        },
        orderBy: { title: "asc" },
      }),
      prisma.ebookReview.groupBy({ by: ["status"], _count: { _all: true } }),
    ]);
    return NextResponse.json({
      success: true,
      data: reviews,
      ebooks,
      counts: Object.fromEntries(counts.map((item) => [item.status, item._count._all])),
    });
  } catch (error) {
    console.error("Gagal memuat moderasi ulasan ebook:", error);
    return NextResponse.json({ success: false, message: "Data ulasan gagal dimuat." }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const access = await getAdmin(request);
    if ("response" in access) return access.response;
    const body = await request.json().catch(() => null);

    if (body?.action === "MODERATE_REVIEW") {
      const id = typeof body.id === "string" ? body.id.trim() : "";
      const status = body.status;
      if (!id || !["APPROVED", "HIDDEN"].includes(status)) {
        return NextResponse.json({ success: false, message: "Data moderasi tidak valid." }, { status: 400 });
      }
      const review = await prisma.ebookReview.update({
        where: { id },
        data: { status, moderatedAt: new Date(), moderatedById: access.admin.id },
        select: { id: true, status: true },
      });
      return NextResponse.json({ success: true, data: review, message: status === "APPROVED" ? "Testimonial diterbitkan." : "Testimonial disembunyikan." });
    }

    if (body?.action === "UPDATE_SETTINGS") {
      const ebookId = typeof body.ebookId === "string" ? body.ebookId.trim() : "";
      const keys = ["showViews", "showSales", "showRating", "showTestimonials", "reviewsEnabled"] as const;
      if (!ebookId || keys.some((key) => typeof body[key] !== "boolean")) {
        return NextResponse.json({ success: false, message: "Pengaturan ebook tidak valid." }, { status: 400 });
      }
      const ebook = await prisma.ebook.update({
        where: { id: ebookId },
        data: {
          showViews: body.showViews,
          showSales: body.showSales,
          showRating: body.showRating,
          showTestimonials: body.showTestimonials,
          reviewsEnabled: body.reviewsEnabled,
        },
        select: { id: true, title: true, showViews: true, showSales: true, showRating: true, showTestimonials: true, reviewsEnabled: true },
      });
      return NextResponse.json({ success: true, data: ebook, message: "Pengaturan tampilan ebook berhasil disimpan." });
    }

    return NextResponse.json({ success: false, message: "Aksi tidak dikenali." }, { status: 400 });
  } catch (error) {
    console.error("Gagal memperbarui moderasi/pengaturan ebook:", error);
    return NextResponse.json({ success: false, message: "Perubahan gagal disimpan." }, { status: 500 });
  }
}
