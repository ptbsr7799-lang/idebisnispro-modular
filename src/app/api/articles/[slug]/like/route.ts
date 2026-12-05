
import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  SESSION_COOKIE,
  verifySessionToken,
} from "@/lib/auth";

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
          message: "Silakan login untuk menyukai artikel.",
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

    const existingLike = await prisma.articleLike.findUnique({
      where: {
        articleId_userId: {
          articleId: article.id,
          userId: user.id,
        },
      },
      select: { id: true },
    });

    let isLiked: boolean;

    if (existingLike) {
      await prisma.articleLike.delete({
        where: {
          articleId_userId: {
            articleId: article.id,
            userId: user.id,
          },
        },
      });

      isLiked = false;
    } else {
      try {
        await prisma.articleLike.create({
          data: {
            id: randomUUID(),
            articleId: article.id,
            userId: user.id,
          },
        });

        isLiked = true;
      } catch (error: unknown) {
        // Jika dua permintaan datang bersamaan, constraint
        // unik Prisma tetap mencegah suka ganda.
        const existing = await prisma.articleLike.findUnique({
          where: {
            articleId_userId: {
              articleId: article.id,
              userId: user.id,
            },
          },
          select: { id: true },
        });

        if (!existing) throw error;

        isLiked = true;
      }
    }

    const likesCount = await prisma.articleLike.count({
      where: { articleId: article.id },
    });

    return NextResponse.json({
      success: true,
      data: {
        isLiked,
        likesCount,
      },
      message: isLiked
        ? "Artikel berhasil disukai."
        : "Suka artikel dibatalkan.",
    });
  } catch (error) {
    console.error("POST /api/articles/[slug]/like error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Gagal memperbarui suka artikel.",
      },
      { status: 500 },
    );
  }
}
