
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function authorizeAdmin(request: NextRequest) {
  const session = verifySessionToken(
    request.cookies.get(SESSION_COOKIE)?.value,
  );

  if (!session) {
    return NextResponse.json(
      { success: false, message: "Silakan login terlebih dahulu." },
      { status: 401 },
    );
  }

  const admin = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { id: true, role: true },
  });

  if (!admin || admin.role !== "ADMIN") {
    return NextResponse.json(
      { success: false, message: "Akses khusus admin." },
      { status: 403 },
    );
  }

  return { id: admin.id };
}

export async function GET(request: NextRequest) {
  try {
    const auth = await authorizeAdmin(request);
    if (auth instanceof NextResponse) return auth;

    const comments = await prisma.articleComment.findMany({
      where: { status: "PENDING" },
      orderBy: { createdAt: "asc" },
      take: 200,
      select: {
        id: true,
        content: true,
        createdAt: true,
        article: { select: { title: true, slug: true } },
        user: { select: { name: true, email: true } },
      },
    });

    return NextResponse.json({ success: true, data: comments });
  } catch (error) {
    console.error("GET pending article comments:", error);
    return NextResponse.json(
      { success: false, message: "Gagal memuat komentar." },
      { status: 500 },
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const auth = await authorizeAdmin(request);
    if (auth instanceof NextResponse) return auth;

    const body: unknown = await request.json().catch(() => null);

    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { success: false, message: "Data permintaan tidak valid." },
        { status: 400 },
      );
    }

    const input = body as Record<string, unknown>;
    const id = typeof input.id === "string" ? input.id : "";
    const status = input.status;

    if (!id || !["APPROVED", "HIDDEN"].includes(String(status))) {
      return NextResponse.json(
        {
          success: false,
          message: "ID atau status moderasi tidak valid.",
        },
        { status: 400 },
      );
    }

    const updated = await prisma.articleComment.update({
      where: { id },
      data: {
        status: status as "APPROVED" | "HIDDEN",
        moderatedAt: new Date(),
        moderatedById: auth.id,
      },
      select: { id: true, status: true },
    });

    return NextResponse.json({
      success: true,
      message:
        status === "APPROVED"
          ? "Komentar disetujui dan dapat dilihat publik."
          : "Komentar disembunyikan.",
      data: updated,
    });
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2025"
    ) {
      return NextResponse.json(
        { success: false, message: "Komentar tidak ditemukan." },
        { status: 404 },
      );
    }

    console.error("PATCH article comment moderation:", error);
    return NextResponse.json(
      { success: false, message: "Gagal memoderasi komentar." },
      { status: 500 },
    );
  }
}
