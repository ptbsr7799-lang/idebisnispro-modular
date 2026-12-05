import { NextResponse } from "next/server";
import { prisma } from "@/modules/database/server/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [ebooks, sales, ratings, categories] = await Promise.all([
      prisma.ebook.findMany({
        where: {
          categoryInfo: {
            is: {
              isActive: true,
              parent: { is: { isActive: true } },
            },
          },
        },
        select: {
          id: true, title: true, slug: true, description: true,
          price: true, discountPrice: true, category: true, coverUrl: true,
          categoryInfo: { select: {
            id: true, name: true, slug: true, parentId: true,
            parent: { select: { id: true, name: true, slug: true } },
          } },
          isFree: true, productType: true, bundleProductIds: true, bundleFeatures: true, views: true, likes: true, createdAt: true,
          showViews: true, showSales: true, showRating: true,
          showTestimonials: true, reviewsEnabled: true,
          cornerBadgeEnabled: true, cornerBadgeText: true,
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.orderItem.groupBy({ by: ["ebookId"], where: { order: { status: "PAID" } }, _count: { _all: true } }),
      prisma.ebookReview.groupBy({ by: ["ebookId"], where: { status: "APPROVED" }, _avg: { rating: true }, _count: { _all: true } }),
      prisma.ebookCategoryItem.findMany({
        where: { isActive: true, parentId: null },
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
        select: {
          id: true, name: true, slug: true, description: true, sortOrder: true,
          children: {
            where: { isActive: true },
            orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
            select: { id: true, name: true, slug: true, description: true, sortOrder: true },
          },
        },
      }),
    ]);

    // Edukasi Bisnis selalu di posisi pertama dan Umum selalu terakhir.
    // Semua kategori utama tambahan mengikuti urutan yang diatur Admin.
    const storefrontPriority = (category: (typeof categories)[number]) => {
      if (category.id === "ebook-main-edukasi-bisnis" || category.slug === "edukasi-bisnis") return 0;
      if (category.id === "ebook-main-umum" || category.slug === "umum-koleksi") return 2;
      return 1;
    };
    categories.sort((a, b) =>
      storefrontPriority(a) - storefrontPriority(b) ||
      a.sortOrder - b.sortOrder ||
      a.name.localeCompare(b.name, "id")
    );

    const allBundleIds = [...new Set(ebooks.flatMap(item => item.productType === "BUNDLE" ? item.bundleProductIds : []))];
    const bundleProducts = allBundleIds.length ? await prisma.ebook.findMany({ where: { id: { in: allBundleIds } }, select: { id: true, title: true } }) : [];
    const bundleProductMap = new Map(bundleProducts.map(item => [item.id, item.title]));
    const salesMap = new Map(sales.map((item) => [item.ebookId, item._count._all]));
    const ratingMap = new Map(ratings.map((item) => [item.ebookId, { average: Number(item._avg.rating || 0), count: item._count._all }]));
    const data = ebooks.map((ebook) => {
      const rating = ratingMap.get(ebook.id);
      return { ...ebook, bundleProducts: ebook.bundleProductIds.map(id => ({ id, title: bundleProductMap.get(id) || "Produk tidak tersedia" })), salesCount: salesMap.get(ebook.id) || 0, averageRating: rating?.average || 0, ratingCount: rating?.count || 0 };
    });
    return NextResponse.json({ success: true, total: data.length, categories, data });
  } catch (error) {
    console.error("Gagal mengambil katalog ebook:", error);
    return NextResponse.json({ success: false, message: "Katalog ebook gagal dimuat." }, { status: 500 });
  }
}
