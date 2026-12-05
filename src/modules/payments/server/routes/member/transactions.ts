import { NextRequest, NextResponse } from "next/server";
import { requireMemberAccess } from "@/modules/authentication/server/member-access";
import { prisma } from "@/modules/database/server/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PAGE_SIZE_DEFAULT = 10;
const PAGE_SIZE_MAX = 50;

export async function GET(request: NextRequest) {
  try {
    const access = await requireMemberAccess(request);
    if (!access.ok) return access.response;

    const userId = access.userId;
    const searchParams = request.nextUrl.searchParams;

    const requestedPage = Number(searchParams.get("page") || 1);
    const requestedLimit = Number(
      searchParams.get("limit") || PAGE_SIZE_DEFAULT
    );

    const page =
      Number.isSafeInteger(requestedPage) && requestedPage > 0
        ? requestedPage
        : 1;

    const limit =
      Number.isSafeInteger(requestedLimit) && requestedLimit > 0
        ? Math.min(requestedLimit, PAGE_SIZE_MAX)
        : PAGE_SIZE_DEFAULT;

    const take = page * limit;

    const [
      commissionCount,
      royaltyCount,
      withdrawalCount,
      monthlyBonusCount,
      voucherUsageCount,
      commissions,
      royalties,
      monthlyBonuses,
      voucherUsages,
      withdrawals,
    ] = await Promise.all([
      prisma.commission.count({
        where: { agentId: userId },
      }),

      prisma.yearlyRoyaltyDistribution.count({
        where: {
          agentId: userId,
          pool: {
            is: {
              distributedAt: { not: null },
            },
          },
        },
      }),

      prisma.withdrawal.count({
        where: { userId },
      }),

      prisma.monthlyPersonalBonus.count({
        where: { userId },
      }),

      prisma.personalBonusVoucherUsage.count({
        where: {
          status: "REDEEMED",
          voucher: { is: { userId } },
        },
      }),

      prisma.commission.findMany({
        where: { agentId: userId },
        orderBy: [
          { createdAt: "desc" },
          { id: "desc" },
        ],
        take,
        select: {
          id: true,
          orderId: true,
          amount: true,
          type: true,
          createdAt: true,
        },
      }),

      prisma.yearlyRoyaltyDistribution.findMany({
        where: {
          agentId: userId,
          pool: {
            is: {
              distributedAt: { not: null },
            },
          },
        },
        orderBy: [
          { createdAt: "desc" },
          { id: "desc" },
        ],
        take,
        select: {
          id: true,
          amount: true,
          shares: true,
          createdAt: true,
          pool: {
            select: {
              year: true,
            },
          },
        },
      }),

      prisma.monthlyPersonalBonus.findMany({
        where: { userId },
        orderBy: [
          { year: "desc" },
          { month: "desc" },
        ],
        take,
        select: {
          id: true,
          year: true,
          month: true,
          turnover: true,
          rate: true,
          amount: true,
          createdAt: true,
          updatedAt: true,
        },
      }),

      prisma.personalBonusVoucherUsage.findMany({
        where: {
          status: "REDEEMED",
          voucher: { is: { userId } },
        },
        orderBy: [
          { updatedAt: "desc" },
          { id: "desc" },
        ],
        take,
        select: {
          id: true,
          orderId: true,
          discountAmount: true,
          createdAt: true,
          updatedAt: true,
          voucher: {
            select: { code: true },
          },
        },
      }),

      prisma.withdrawal.findMany({
        where: { userId },
        orderBy: [
          { createdAt: "desc" },
          { id: "desc" },
        ],
        take,
        select: {
          id: true,
          amount: true,
          status: true,
          notes: true,
          createdAt: true,
          paidAt: true,
          approvedAt: true,
          rejectedAt: true,
        },
      }),
    ]);

    const transactions = [
      ...commissions.map((item) => ({
        id: `commission-${item.id}`,
        category: "INCOME",
        type: "Komisi Referral",
        reference: item.orderId,
        amount: item.amount,
        status: "TERCATAT",
        direction: "IN",
        createdAt: item.createdAt,
        notes: item.type,
      })),

      ...royalties.map((item) => ({
        id: `royalty-${item.id}`,
        category: "INCOME",
        type: "Pembagian Hasil Tahunan",
        reference: `Tahun ${item.pool.year}`,
        amount: item.amount,
        status: "DIKREDITKAN",
        direction: "IN",
        createdAt: item.createdAt,
        notes: `${item.shares} saham pembagian hasil`,
      })),

      ...monthlyBonuses.map((item) => ({
        id: `monthly-bonus-${item.id}`,
        category: "INCOME",
        type: "Bonus Pribadi Bulanan",
        reference: `Bulan ${String(item.month).padStart(2, "0")}/${item.year}`,
        amount: item.amount,
        status: "DIKREDITKAN",
        direction: "IN",
        createdAt: item.updatedAt,
        notes: `Omzet pribadi Rp${item.turnover.toLocaleString("id-ID")} · tarif ${item.rate}%`,
      })),

      ...voucherUsages.map((item) => ({
        id: `personal-voucher-${item.id}`,
        category: "EXPENSE",
        type: "Diskon Voucher Bonus Pribadi",
        reference: item.orderId,
        amount: item.discountAmount,
        status: "DIGUNAKAN",
        direction: "OUT",
        createdAt: item.updatedAt,
        notes: `Voucher ${item.voucher.code}`,
      })),

      ...withdrawals.map((item) => ({
        id: `withdrawal-${item.id}`,
        category: "WITHDRAWAL",
        type: "Penarikan Saldo",
        reference: "",
        amount: item.amount,
        status: item.status,
        direction: item.status === "PAID" ? "OUT" : "RESERVED",
        createdAt: item.createdAt,
        paidAt: item.paidAt,
        approvedAt: item.approvedAt,
        rejectedAt: item.rejectedAt,
        notes: item.notes,
      })),
    ];

    transactions.sort((a, b) => {
      const dateDifference =
        new Date(b.createdAt).getTime() -
        new Date(a.createdAt).getTime();

      if (dateDifference !== 0) return dateDifference;

      return b.id.localeCompare(a.id);
    });

    const total = commissionCount + royaltyCount + withdrawalCount + monthlyBonusCount + voucherUsageCount;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const startIndex = (page - 1) * limit;

    return NextResponse.json({
      success: true,
      data: transactions.slice(startIndex, startIndex + limit),
      pagination: {
        page,
        limit,
        total,
        totalPages,
      },
    });
  } catch (error) {
    console.error("Gagal memuat riwayat transaksi:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Riwayat transaksi gagal dimuat.",
      },
      { status: 500 }
    );
  }
}