import { requireMemberAccess } from "@/modules/authentication/server/member-access";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/modules/database/server/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const access = await requireMemberAccess(request);
    if (!access.ok) return access.response;

    const userId = access.userId;

    const [
      commissionResult,
      royaltyResult,
      monthlyBonusResult,
      voucherUsedResult,
      voucherReserveResult,
      pendingExpiredVoucherResult,
      paidWithdrawalResult,
    ] = await Promise.all([
        prisma.commission.aggregate({
          where: { agentId: userId },
          _sum: { amount: true },
          _count: { _all: true },
        }),

        prisma.yearlyRoyaltyDistribution.aggregate({
          where: {
            agentId: userId,
            pool: {
              is: {
                distributedAt: { not: null },
              },
            },
          },
          _sum: { amount: true },
        }),

        prisma.monthlyPersonalBonus.aggregate({
          where: { userId },
          _sum: { amount: true },
        }),

        prisma.personalBonusVoucher.aggregate({
          where: { userId },
          _sum: { usedDiscountAmount: true },
        }),

        prisma.personalBonusVoucher.aggregate({
          where: {
            userId,
            isActive: true,
            OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
          },
          _sum: { reservedDiscountAmount: true },
        }),

        prisma.personalBonusVoucherUsage.aggregate({
          where: {
            status: "RESERVED",
            voucher: {
              is: {
                userId,
                OR: [{ isActive: false }, { expiresAt: { lte: new Date() } }],
              },
            },
          },
          _sum: { discountAmount: true },
        }),

        prisma.withdrawal.aggregate({
          where: {
            userId,
            status: "PAID",
          },
          _sum: { amount: true },
        }),
      ]);

    const totalKomisi = commissionResult._sum.amount ?? 0;
    const totalRoyalty = royaltyResult._sum.amount ?? 0;
    const totalMonthlyPersonalBonus = monthlyBonusResult._sum.amount ?? 0;
    const totalVoucherDiscountUsed = voucherUsedResult._sum.usedDiscountAmount ?? 0;
    const totalVoucherDiscountReserved =
      (voucherReserveResult._sum.reservedDiscountAmount ?? 0) +
      (pendingExpiredVoucherResult._sum.discountAmount ?? 0);

    // Cash In mencakup komisi, insentif tahunan, dan bonus pribadi bulanan.
    const totalBonus = totalKomisi + totalRoyalty + totalMonthlyPersonalBonus;

    // Cash Out hanya penarikan yang benar-benar sudah dibayar.
    const totalCashOut = paidWithdrawalResult._sum.amount ?? 0;

    // Saldo Akhir adalah hak member setelah pembayaran.
    const saldoAkhir =
      totalBonus - totalCashOut - totalVoucherDiscountUsed - totalVoucherDiscountReserved;

    return NextResponse.json({
      success: true,
      data: {
        totalBonus,
        totalKomisi,
        totalRoyalty,
        totalMonthlyPersonalBonus,
        totalVoucherDiscountUsed,
        totalVoucherDiscountReserved,
        totalCashOut,
        saldoAkhir,
      },
    });
  } catch (error) {
    console.error("Gagal memuat saldo member:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Saldo member gagal dimuat.",
      },
      { status: 500 }
    );
  }
}