import { randomUUID } from "node:crypto";
import { requireMemberAccess } from "@/modules/authentication/server/member-access";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/modules/database/server/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type BundleSnapshot = { productIds?: unknown };

async function memberHasLibraryAccess(userId: string, ebookId: string) {
  const saved = await prisma.savedEbook.findUnique({
    where: { userId_ebookId: { userId, ebookId } },
    select: { id: true },
  });
  if (saved) return true;

  const purchases = await prisma.orderItem.findMany({
    where: { order: { userId, status: "PAID" } },
    select: {
      ebookId: true,
      bundleSnapshot: true,
      ebook: { select: { id: true, productType: true } },
    },
  });

  return purchases.some(item => {
    if (item.ebookId === ebookId && item.ebook.productType !== "BUNDLE") return true;
    const snapshot = item.bundleSnapshot as BundleSnapshot | null;
    return Array.isArray(snapshot?.productIds) &&
      snapshot.productIds.some(id => id === ebookId);
  });
}

export async function GET(request: NextRequest) {
  try {
    const access = await requireMemberAccess(request);
    if (!access.ok) return access.response;

    const userId = access.userId;
    const [savedRows, paidOrderItems] = await Promise.all([
      prisma.savedEbook.findMany({
        where: { userId },
        select: {
          isFavorite: true,
          isHidden: true,
          ebook: {
            select: {
              id: true, title: true, slug: true, coverUrl: true,
              pdfUrl: true, htmlUrl: true, isFree: true, productType: true,
            },
          },
        },
      }),
      prisma.orderItem.findMany({
        where: { order: { userId, status: "PAID" } },
        select: {
          ebookId: true,
          bundleSnapshot: true,
          ebook: {
            select: {
              id: true, title: true, slug: true, coverUrl: true,
              pdfUrl: true, htmlUrl: true, isFree: true, productType: true,
            },
          },
        },
      }),
    ]);

    const savedMap = new Map<string, (typeof savedRows)[number]>(savedRows.map(row => [row.ebook.id, row] as const));
    const ebookMap = new Map<string, {
      id: string; title: string; slug: string; coverUrl: string;
      pdfUrl: string; htmlUrl: string | null; isFree: boolean; productType: string;
    }>();

    // Ebook gratis hanya masuk perpustakaan setelah member menekan Ambil Ebook.
    for (const row of savedRows) ebookMap.set(row.ebook.id, row.ebook);

    for (const item of paidOrderItems) {
      if (item.ebook.productType !== "BUNDLE") ebookMap.set(item.ebook.id, item.ebook);
    }

    const bundledProductIds = [...new Set(paidOrderItems.flatMap(item => {
      const snapshot = item.bundleSnapshot as BundleSnapshot | null;
      return Array.isArray(snapshot?.productIds)
        ? snapshot.productIds.filter((id): id is string => typeof id === "string")
        : [];
    }))];

    if (bundledProductIds.length) {
      const bundledEbooks = await prisma.ebook.findMany({
        where: { id: { in: bundledProductIds }, productType: "SINGLE" },
        select: {
          id: true, title: true, slug: true, coverUrl: true,
          pdfUrl: true, htmlUrl: true, isFree: true, productType: true,
        },
      });
      for (const ebook of bundledEbooks) ebookMap.set(ebook.id, ebook);
    }

    const data = Array.from(ebookMap.values()).map(ebook => {
      const saved = savedMap.get(ebook.id);
      return {
        ...ebook,
        isFavorite: Boolean(saved?.isFavorite),
        isHidden: Boolean(saved?.isHidden),
        type: ebook.isFree ? "Gratis" : "Premium (Dibeli)",
      };
    });

    return NextResponse.json({ success: true, total: data.length, data });
  } catch (error) {
    console.error("Gagal memuat perpustakaan member:", error);
    return NextResponse.json(
      { success: false, message: "Perpustakaan gagal dimuat." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const access = await requireMemberAccess(request);
    if (!access.ok) return access.response;

    const body = await request.json().catch(() => null) as {
      action?: string; ebookId?: string; isFavorite?: boolean;
    } | null;
    const action = String(body?.action || "").toUpperCase();
    const ebookId = String(body?.ebookId || "").trim();

    if (!ebookId) {
      return NextResponse.json({ success: false, message: "Ebook tidak valid." }, { status: 400 });
    }

    const ebook = await prisma.ebook.findUnique({
      where: { id: ebookId },
      select: { id: true, isFree: true, productType: true },
    });
    if (!ebook || ebook.productType !== "SINGLE") {
      return NextResponse.json({ success: false, message: "Ebook tidak ditemukan." }, { status: 404 });
    }

    if (action === "ADD_FREE") {
      if (!ebook.isFree) {
        return NextResponse.json({ success: false, message: "Produk ini bukan ebook gratis." }, { status: 400 });
      }
      const saved = await prisma.savedEbook.upsert({
        where: { userId_ebookId: { userId: access.userId, ebookId } },
        create: {
          id: randomUUID(), userId: access.userId, ebookId,
          isFavorite: false, isHidden: false,
        },
        update: { isHidden: false },
      });
      return NextResponse.json({ success: true, message: "Ebook gratis berhasil ditambahkan ke perpustakaan.", data: saved });
    }

    const hasAccess = await memberHasLibraryAccess(access.userId, ebookId);
    if (!hasAccess) {
      return NextResponse.json({ success: false, message: "Ebook belum menjadi bagian dari perpustakaan Anda." }, { status: 403 });
    }

    if (action === "FAVORITE") {
      const isFavorite = body?.isFavorite === true;
      const saved = await prisma.savedEbook.upsert({
        where: { userId_ebookId: { userId: access.userId, ebookId } },
        create: { id: randomUUID(), userId: access.userId, ebookId, isFavorite, isHidden: false },
        update: { isFavorite },
      });
      return NextResponse.json({
        success: true,
        message: isFavorite ? "Ebook ditambahkan ke favorit." : "Ebook dihapus dari favorit.",
        data: saved,
      });
    }

    if (action === "HIDE" || action === "RESTORE") {
      const isHidden = action === "HIDE";
      const saved = await prisma.savedEbook.upsert({
        where: { userId_ebookId: { userId: access.userId, ebookId } },
        create: { id: randomUUID(), userId: access.userId, ebookId, isFavorite: false, isHidden },
        update: { isHidden },
      });
      return NextResponse.json({
        success: true,
        message: isHidden ? "Ebook disembunyikan dari perpustakaan." : "Ebook dikembalikan ke perpustakaan.",
        data: saved,
      });
    }

    return NextResponse.json({ success: false, message: "Aksi tidak dikenali." }, { status: 400 });
  } catch (error) {
    console.error("Gagal memperbarui perpustakaan member:", error);
    return NextResponse.json(
      { success: false, message: "Perubahan perpustakaan gagal disimpan." },
      { status: 500 }
    );
  }
}
