import type { Prisma } from "@prisma/client";
import type { BonusSettings } from "@/modules/referral-policy/server/bonus-settings";

const CATEGORY_KEYS: Record<
  string,
  keyof BonusSettings["retail"]["activeCategoryRates"]
> = {
  umum: "UMUM",
  "level-1-pemula": "LEVEL_1_PEMULA",
  "level-2-autopilot": "LEVEL_2_AUTOPILOT",
  "level-3-ekspansi": "LEVEL_3_EKSPANSI",
  "level-4-ipo": "LEVEL_4_CORPORATE",
  "level-4-corporate": "LEVEL_4_CORPORATE",
  "package-promo-1": "PACKAGE_PROMO_1",
  "package-promo-2": "PACKAGE_PROMO_2",
  "package-promo-3": "PACKAGE_PROMO_3",
};

const LEGACY_CATEGORY_KEYS: Record<
  string,
  keyof BonusSettings["retail"]["activeCategoryRates"]
> = {
  UMUM: "UMUM",
  LEVEL_1_PEMULA: "LEVEL_1_PEMULA",
  LEVEL_2_AUTOPILOT: "LEVEL_2_AUTOPILOT",
  LEVEL_3_EKSPANSI: "LEVEL_3_EKSPANSI",
  LEVEL_4_IPO: "LEVEL_4_CORPORATE",
};

export type RetailReferralPosition = {
  memberStatus: "FREE" | "AKTIF";
  rate: number;
  categoryKey: string | null;
  categoryLabel: string;
  nextCategoryKey: string | null;
  nextCategoryLabel: string | null;
  nextRate: number | null;
  isModeOne: boolean;
};

function categoryKey(ebook: {
  category?: string | null;
  categoryInfo?: {
    slug?: string | null;
    parent?: { slug?: string | null } | null;
  } | null;
}) {
  const slug = ebook.categoryInfo?.slug ?? "";
  const parentSlug = ebook.categoryInfo?.parent?.slug ?? "";

  if (slug === "edukasi-bisnis" || parentSlug === "edukasi-bisnis") {
    return (
      CATEGORY_KEYS[slug] ??
      LEGACY_CATEGORY_KEYS[ebook.category ?? ""] ??
      null
    );
  }

  return (
    CATEGORY_KEYS[slug] ??
    LEGACY_CATEGORY_KEYS[ebook.category ?? ""] ??
    (slug ? "UMUM" : null)
  );
}

const LABELS: Record<string, string> = {
  UMUM: "UMUM",
  LEVEL_1_PEMULA: "PEMULA",
  LEVEL_2_AUTOPILOT: "AUTOPILOT",
  LEVEL_3_EKSPANSI: "EKSPANSI",
  LEVEL_4_CORPORATE: "CORPORATE",
  PACKAGE_PROMO_1: "PAKET BISNIS 1",
  PACKAGE_PROMO_2: "PAKET BISNIS 2",
  PACKAGE_PROMO_3: "PAKET BISNIS 3",
};

export async function getRetailReferralPosition(
  tx: Prisma.TransactionClient,
  userId: string,
  memberStatus: "FREE" | "AKTIF",
  settings: BonusSettings,
): Promise<RetailReferralPosition> {
  const isModeOne = settings.activeReferralMode === "LEVEL_1";

  // Mode 4 tidak menggunakan perhitungan posisi berdasarkan riwayat pembelian.
  if (!isModeOne) {
    return {
      memberStatus,
      rate: 0,
      categoryKey: null,
      categoryLabel: "Mode 4 Level",
      nextCategoryKey: null,
      nextCategoryLabel: null,
      nextRate: null,
      isModeOne: false,
    };
  }

  // Anggota FREE selalu menggunakan persentase FREE dari pengaturan Admin.
  if (memberStatus === "FREE") {
    return {
      memberStatus,
      rate: settings.retail.freeRate,
      categoryKey: null,
      categoryLabel: "Anggota FREE",
      nextCategoryKey: null,
      nextCategoryLabel: null,
      nextRate: null,
      isModeOne: true,
    };
  }

  // Ambil seluruh transaksi PAID milik anggota.
  const paidOrders = await tx.order.findMany({
    where: {
      userId,
      status: "PAID",
    },
    select: {
      items: {
        select: {
          ebookId: true,
          bundleSnapshot: true,
          ebook: {
            select: {
              productType: true,
              category: true,
              categoryInfo: {
                select: {
                  slug: true,
                  parent: {
                    select: {
                      slug: true,
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  });

  const includedIds = new Set<string>();
  const keys = new Set<string>();

  // Kumpulkan kategori dari pembelian ebook dan isi paket bundle.
  for (const order of paidOrders) {
    for (const item of order.items) {
      const snapshot = item.bundleSnapshot as {
        productIds?: unknown;
      } | null;

      const productIds = snapshot?.productIds;

      if (
        item.ebook.productType === "BUNDLE" &&
        Array.isArray(productIds)
      ) {
        for (const id of productIds) {
          if (typeof id === "string" && id) {
            includedIds.add(id);
          }
        }
      } else {
        const key = categoryKey(item.ebook);

        if (key) {
          keys.add(key);
        }
      }
    }
  }

  // Ambil kategori ebook yang termasuk dalam bundle.
  if (includedIds.size > 0) {
    const includedBooks = await tx.ebook.findMany({
      where: {
        id: {
          in: Array.from(includedIds),
        },
      },
      select: {
        category: true,
        categoryInfo: {
          select: {
            slug: true,
            parent: {
              select: {
                slug: true,
              },
            },
          },
        },
      },
    });

    for (const book of includedBooks) {
      const key = categoryKey(book);

      if (key) {
        keys.add(key);
      }
    }
  }

  // Tentukan kategori tertinggi berdasarkan persentase pengaturan Admin.
  const ranked = Object.entries(settings.retail.activeCategoryRates)
    .filter(([key, rate]) => keys.has(key) && Number.isFinite(rate))
    .sort((a, b) => b[1] - a[1]);

  const achieved = ranked[0] ?? null;

  const currentRate =
    achieved?.[1] ??
    settings.retail.activeCategoryRates.UMUM ??
    0;

  // Cari kategori berikutnya yang persentasenya lebih tinggi.
  const next =
    Object.entries(settings.retail.activeCategoryRates)
      .filter(
        ([key, rate]) =>
          !keys.has(key) && rate > currentRate,
      )
      .sort((a, b) => a[1] - b[1])[0] ?? null;

  return {
    memberStatus,
    rate:
      achieved?.[1] ??
      settings.retail.activeCategoryRates.UMUM ??
      0,
    categoryKey: achieved?.[0] ?? null,
    categoryLabel: achieved
      ? LABELS[achieved[0]] ?? achieved[0]
      : "Belum ada kategori pembelian",
    nextCategoryKey: next?.[0] ?? null,
    nextCategoryLabel: next
      ? LABELS[next[0]] ?? next[0]
      : null,
    nextRate: next?.[1] ?? null,
    isModeOne: true,
  };
}
