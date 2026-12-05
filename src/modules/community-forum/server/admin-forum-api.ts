import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/modules/database/server/prisma";
import { SESSION_COOKIE, verifySessionToken } from "@/modules/authentication/server/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function authorizeAdmin(request: NextRequest) {
  const session = verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value);
  if (!session) {
    return NextResponse.json({ success: false, message: "Silakan login terlebih dahulu." }, { status: 401 });
  }
  const admin = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { id: true, role: true },
  });
  if (!admin || admin.role !== "ADMIN") {
    return NextResponse.json({ success: false, message: "Akses khusus admin." }, { status: 403 });
  }
  return { id: admin.id };
}

export async function GET(request: NextRequest) {
  try {
    const auth = await authorizeAdmin(request);
    if (auth instanceof NextResponse) return auth;

    const [threads, posts] = await Promise.all([
      prisma.forumThread.findMany({
        where: { status: "PENDING" },
        orderBy: { createdAt: "asc" },
        take: 200,
        select: {
          id: true, title: true, slug: true, body: true, createdAt: true,
          author: { select: { name: true, email: true } },
        },
      }),
      prisma.forumPost.findMany({
        where: { status: "PENDING" },
        orderBy: { createdAt: "asc" },
        take: 200,
        select: {
          id: true, body: true, createdAt: true,
          author: { select: { name: true, email: true } },
          thread: { select: { title: true, slug: true } },
        },
      }),
    ]);

    const data = [
      ...threads.map((item) => ({ ...item, type: "THREAD" as const, threadTitle: item.title })),
      ...posts.map((item) => ({ ...item, type: "POST" as const, title: "Komentar diskusi", threadTitle: item.thread.title, slug: item.thread.slug })),
    ].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());

    return NextResponse.json({ success: true, data });
  } catch (error) {
    console.error("GET pending Forum moderation:", error);
    return NextResponse.json({ success: false, message: "Gagal memuat antrean moderasi Forum." }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const auth = await authorizeAdmin(request);
    if (auth instanceof NextResponse) return auth;

    const input: unknown = await request.json().catch(() => null);
    if (!input || typeof input !== "object") {
      return NextResponse.json({ success: false, message: "Data permintaan tidak valid." }, { status: 400 });
    }

    const body = input as Record<string, unknown>;
    const id = typeof body.id === "string" ? body.id : "";
    const type = body.type;
    const status = body.status;

    if (!id || !["THREAD", "POST"].includes(String(type)) || !["APPROVED", "HIDDEN"].includes(String(status))) {
      return NextResponse.json({ success: false, message: "ID atau status moderasi tidak valid." }, { status: 400 });
    }

    const data = {
      status: status as "APPROVED" | "HIDDEN",
      moderatedAt: new Date(),
      moderatedById: auth.id,
    };

    if (type === "THREAD") {
      await prisma.forumThread.update({ where: { id }, data });
    } else {
      const post = await prisma.forumPost.update({
        where: { id },
        data,
        select: { threadId: true },
      });
      if (status === "APPROVED") {
        await prisma.forumThread.update({
          where: { id: post.threadId },
          data: { lastActivityAt: new Date() },
        });
      }
    }

    return NextResponse.json({
      success: true,
      message: status === "APPROVED" ? "Konten Forum disetujui dan dapat dilihat publik." : "Konten Forum disembunyikan.",
    });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2025") {
      return NextResponse.json({ success: false, message: "Konten Forum tidak ditemukan." }, { status: 404 });
    }
    console.error("PATCH Forum moderation:", error);
    return NextResponse.json({ success: false, message: "Gagal memoderasi konten Forum." }, { status: 500 });
  }
}
