import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { prisma } from "@/modules/database/server/prisma";
import { requireMemberAccess } from "@/modules/authentication/server/member-access";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function getAccessibleEbook(ebookId: string, userId: string) {
  return prisma.ebook.findFirst({
    where: {
      id: ebookId,
      OR: [
        { isFree: true },
        { orderItems: { some: { order: { userId, status: "PAID" } } } },
      ],
    },
    select: { id: true },
  });
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ ebookId: string }> }
) {
  try {
    const access = await requireMemberAccess(request);
    if (!access.ok) return access.response;

    const { ebookId } = await context.params;
    if (!ebookId || ebookId.length > 200) {
      return NextResponse.json({ success: false, message: "ID ebook tidak valid." }, { status: 400 });
    }

    const ebook = await getAccessibleEbook(ebookId, access.userId);
    if (!ebook) {
      return NextResponse.json({ success: false, message: "Ebook tidak ditemukan atau Anda belum memiliki akses." }, { status: 403 });
    }

    const progress = await prisma.ebookReadingProgress.findUnique({
      where: { userId_ebookId: { userId: access.userId, ebookId } },
      select: { contentType: true, pageNumber: true, scrollPercent: true, lastReadAt: true },
    });

    return NextResponse.json({ success: true, data: progress });
  } catch (error) {
    console.error("Gagal mengambil riwayat baca ebook:", error);
    return NextResponse.json({ success: false, message: "Riwayat baca gagal dimuat." }, { status: 500 });
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ ebookId: string }> }
) {
  try {
    const access = await requireMemberAccess(request);
    if (!access.ok) return access.response;

    const { ebookId } = await context.params;
    if (!ebookId || ebookId.length > 200) {
      return NextResponse.json({ success: false, message: "ID ebook tidak valid." }, { status: 400 });
    }

    const ebook = await getAccessibleEbook(ebookId, access.userId);
    if (!ebook) {
      return NextResponse.json({ success: false, message: "Ebook tidak ditemukan atau Anda belum memiliki akses." }, { status: 403 });
    }

    const body = await request.json().catch(() => null);
    const contentType = body?.contentType === "HTML" ? "HTML" : "PDF";
    const pageNumber = Number(body?.pageNumber ?? 1);
    const scrollPercent = Number(body?.scrollPercent ?? 0);

    if (!Number.isInteger(pageNumber) || pageNumber < 1 || pageNumber > 100000 ||
        !Number.isFinite(scrollPercent) || scrollPercent < 0 || scrollPercent > 1) {
      return NextResponse.json({ success: false, message: "Posisi baca tidak valid." }, { status: 400 });
    }

    const progress = await prisma.ebookReadingProgress.upsert({
      where: { userId_ebookId: { userId: access.userId, ebookId } },
      create: {
        id: randomUUID(), userId: access.userId, ebookId, contentType,
        pageNumber, scrollPercent, lastReadAt: new Date(),
      },
      update: { contentType, pageNumber, scrollPercent, lastReadAt: new Date() },
      select: { contentType: true, pageNumber: true, scrollPercent: true, lastReadAt: true },
    });

    return NextResponse.json({ success: true, data: progress });
  } catch (error) {
    console.error("Gagal menyimpan riwayat baca ebook:", error);
    return NextResponse.json({ success: false, message: "Riwayat baca gagal disimpan." }, { status: 500 });
  }
}
