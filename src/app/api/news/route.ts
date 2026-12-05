import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams;
    const page = Math.max(1, Number(params.get("page")) || 1);
    const limit = Math.min(30, Math.max(1, Number(params.get("limit")) || 10));
    const category = params.get("category") || "";
    const now = new Date();

    const where = {
      status: "PUBLISHED" as const,
      publishedAt: { lte: now },
      ...(category ? { category: category as "PASAR_SAHAM" | "HARGA_SEMBAKO" | "RESEP_MASAKAN" | "EDUKASI" | "DUNIA_USAHA" } : {}),
    };

    const [total, records] = await prisma.$transaction([
      prisma.news.count({ where }),
      prisma.news.findMany({
        where,
        orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
        // Halaman pertama memakai satu slot untuk headline unggulan.
        // Halaman berikutnya melanjutkan daftar tanpa mengulang headline.
        skip: page === 1 ? 0 : (page - 1) * limit + 1,
        take: limit + (page === 1 ? 1 : 0),
        select: {
          id: true, title: true, slug: true, excerpt: true,
          category: true, imageUrl: true, imageAlt: true,
          publishedAt: true, createdAt: true,
        },
      }),
    ]);

    const featured = page === 1 ? records[0] ?? null : null;
    const data = page === 1 ? records.slice(1) : records;

    return NextResponse.json({
      success: true,
      featured,
      data,
      pagination: {
        page, limit, total,
        totalPages: Math.max(1, Math.ceil(Math.max(0, total - 1) / limit)),
      },
    });
  } catch (error) {
    console.error("GET /api/news error:", error);
    return NextResponse.json(
      { success: false, message: "Gagal memuat berita." },
      { status: 500 }
    );
  }
}
