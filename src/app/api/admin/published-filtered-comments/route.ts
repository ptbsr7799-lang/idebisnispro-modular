
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function normalize(value: string) {
  return value.normalize("NFKC").toLocaleLowerCase("id-ID").trim();
}

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function matchesFilter(content: string, word: string) {
  const normalizedContent = normalize(content);
  const normalizedWord = normalize(word);

  if (!normalizedWord) return false;

  const pattern = new RegExp(
    `(^|[^\\p{L}\\p{N}_])${escapeRegex(normalizedWord)}(?=$|[^\\p{L}\\p{N}_])`,
    "u",
  );

  return pattern.test(normalizedContent);
}

async function requireAdmin(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const session = await verifySessionToken(token);
  if (!session) return null;

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { id: true, role: true },
  });

  if (!user || user.role !== "ADMIN") return null;
  return user;
}

export async function GET(request: NextRequest) {
  try {
    const admin = await requireAdmin(request);

    if (!admin) {
      return NextResponse.json(
        { success: false, message: "Akses admin ditolak." },
        { status: 403 },
      );
    }

    const [words, comments] = await Promise.all([
      prisma.contentFilterWord.findMany({
        where: { isActive: true },
        select: { word: true },
      }),
      prisma.articleComment.findMany({
        where: { status: "APPROVED" },
        orderBy: { createdAt: "desc" },
        take: 2000,
        select: {
          id: true,
          content: true,
          createdAt: true,
          article: { select: { title: true, slug: true } },
          user: { select: { name: true, email: true } },
        },
      }),
    ]);

    const data = comments
      .map((comment) => {
        const matchedWords = words
          .filter((item) => matchesFilter(comment.content, item.word))
          .map((item) => item.word);

        return {
          ...comment,
          createdAt: comment.createdAt.toISOString(),
          matchedWords: [...new Set(matchedWords)],
        };
      })
      .filter((comment) => comment.matchedWords.length > 0);

    return NextResponse.json({
      success: true,
      total: data.length,
      scanned: comments.length,
      data,
    });
  } catch (error) {
    console.error("Published filtered comments GET error:", error);
    return NextResponse.json(
      { success: false, message: "Gagal memindai komentar terbit." },
      { status: 500 },
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const admin = await requireAdmin(request);

    if (!admin) {
      return NextResponse.json(
        { success: false, message: "Akses admin ditolak." },
        { status: 403 },
      );
    }

    const body = await request.json().catch(() => null);
    const id = typeof body?.id === "string" ? body.id.trim() : "";

    if (!id) {
      return NextResponse.json(
        { success: false, message: "ID komentar tidak valid." },
        { status: 400 },
      );
    }

    const comment = await prisma.articleComment.findUnique({
      where: { id },
      select: { id: true, content: true, status: true },
    });

    if (!comment || comment.status !== "APPROVED") {
      return NextResponse.json(
        {
          success: false,
          message: "Komentar tidak ditemukan atau sudah tidak berstatus terbit.",
        },
        { status: 404 },
      );
    }

    const words = await prisma.contentFilterWord.findMany({
      where: { isActive: true },
      select: { word: true },
    });

    const hasMatch = words.some((item) =>
      matchesFilter(comment.content, item.word),
    );

    if (!hasMatch) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Komentar tidak lagi cocok dengan filter aktif. Pindai ulang sebelum menghapus.",
        },
        { status: 409 },
      );
    }

    await prisma.articleComment.delete({ where: { id } });

    return NextResponse.json({
      success: true,
      message: "Komentar yang melanggar filter berhasil dihapus.",
    });
  } catch (error) {
    console.error("Published filtered comments DELETE error:", error);
    return NextResponse.json(
      { success: false, message: "Gagal menghapus komentar." },
      { status: 500 },
    );
  }
}
