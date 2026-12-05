
import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/auth";
import { contentNeedsReview } from "@/lib/content-filter";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ slug: string }>;
};

export async function POST(
  request: NextRequest,
  context: RouteContext,
) {
  try {
    const { slug } = await context.params;

    const session = verifySessionToken(
      request.cookies.get(SESSION_COOKIE)?.value,
    );

    if (!session) {
      return NextResponse.json(
        {
          success: false,
          message: "Silakan login untuk mengirim komentar.",
          code: "UNAUTHENTICATED",
        },
        { status: 401 },
      );
    }

    const user = await prisma.user.findUnique({
      where: { id: session.userId },
      select: { id: true },
    });

    if (!user) {
      return NextResponse.json(
        {
          success: false,
          message: "Sesi pengguna tidak valid. Silakan login kembali.",
          code: "UNAUTHENTICATED",
        },
        { status: 401 },
      );
    }

    const body: unknown = await request.json().catch(() => null);

    if (
      !body ||
      typeof body !== "object" ||
      !("content" in body) ||
      typeof body.content !== "string"
    ) {
      return NextResponse.json(
        { success: false, message: "Isi komentar tidak valid." },
        { status: 400 },
      );
    }

    const content = body.content.trim();

    if (content.length < 3 || content.length > 2000) {
      return NextResponse.json(
        {
          success: false,
          message: "Komentar harus terdiri dari 3–2.000 karakter.",
        },
        { status: 400 },
      );
    }

    const article = await prisma.article.findFirst({
      where: {
        slug,
        publishedAt: { lte: new Date() },
      },
      select: { id: true },
    });

    if (!article) {
      return NextResponse.json(
        { success: false, message: "Artikel tidak ditemukan." },
        { status: 404 },
      );
    }

    // Filter menggunakan daftar kata aktif dari database.
    const moderation = await contentNeedsReview(content);
    const status = moderation.needsReview ? "PENDING" : "APPROVED";

    const comment = await prisma.articleComment.create({
      data: {
        id: randomUUID(),
        articleId: article.id,
        userId: user.id,
        content,
        status,
      },
      select: {
        id: true,
        status: true,
        createdAt: true,
      },
    });

    return NextResponse.json(
      {
        success: true,
        status: comment.status,
        message:
          status === "PENDING"
            ? "Komentar berhasil dikirim dan sedang menunggu pemeriksaan admin."
            : "Komentar berhasil diterbitkan.",
        comment: {
          id: comment.id,
          createdAt: comment.createdAt,
        },
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("POST article comment error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Gagal mengirim komentar. Silakan coba kembali.",
      },
      { status: 500 },
    );
  }
}
