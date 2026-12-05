import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { prisma } from "@/modules/database/server/prisma";
import { requireMemberAccess } from "@/modules/authentication/server/member-access";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MINIMUM_WITHDRAWAL = 50000;

const COUNTED_WITHDRAWAL_STATUSES = [
  "PENDING",
  "APPROVED",
  "PAID",
];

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
      reservedWithdrawalResult,
      paidWithdrawalResult,
      history,
    ] = await Promise.all([
      prisma.commission.aggregate({
        where: { agentId: userId },
        _sum: { amount: true },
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
          status: { in: COUNTED_WITHDRAWAL_STATUSES },
        },
        _sum: { amount: true },
      }),

      prisma.withdrawal.aggregate({
        where: {
          userId,
          status: "PAID",
        },
        _sum: { amount: true },
      }),

      prisma.withdrawal.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        take: 20,
        select: {
          id: true,
          amount: true,
          status: true,
          bankName: true,
          bankAccountNumber: true,
          bankAccountName: true,
          notes: true,
          processedAt: true,
          approvedAt: true,
          paidAt: true,
          rejectedAt: true,
          createdAt: true,
        },
      }),
    ]);

    const totalKomisi = commissionResult._sum.amount ?? 0;
    const totalRoyalty = royaltyResult._sum.amount ?? 0;
    const totalMonthlyPersonalBonus = monthlyBonusResult._sum.amount ?? 0;
    const totalVoucherDiscountUsed = voucherUsedResult._sum.usedDiscountAmount ?? 0;
    const totalVoucherDiscountReserved =
      (voucherReserveResult._sum.reservedDiscountAmount ?? 0) +
      (pendingExpiredVoucherResult._sum.discountAmount ?? 0);

    const totalBonus = totalKomisi + totalRoyalty + totalMonthlyPersonalBonus;
    const totalCashOut = paidWithdrawalResult._sum.amount ?? 0;

    const saldoAkhir = totalBonus - totalCashOut - totalVoucherDiscountUsed - totalVoucherDiscountReserved;

    // PENDING dan APPROVED juga dicadangkan agar tidak bisa
    // digunakan untuk pengajuan penarikan yang lain.
    const totalPenarikan =
      reservedWithdrawalResult._sum.amount ?? 0;

    const saldoTersedia = totalBonus - totalPenarikan - totalVoucherDiscountUsed - totalVoucherDiscountReserved;

    return NextResponse.json({
      success: true,
      data: {
        totalKomisi,
        totalRoyalty,
        totalMonthlyPersonalBonus,
        totalVoucherDiscountUsed,
        totalVoucherDiscountReserved,
        totalBonus,
        totalCashOut,
        saldoAkhir,
        totalPenarikan,
        saldoTersedia,
        minimumPenarikan: MINIMUM_WITHDRAWAL,
        history,
      },
    });
  } catch (error) {
    console.error("Gagal memuat data penarikan:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Data penarikan gagal dimuat.",
      },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const access = await requireMemberAccess(request);
    if (!access.ok) return access.response;

    const userId = access.userId;
    const body = await request.json();
    const amount = Number(body.amount);

    if (
      !Number.isSafeInteger(amount) ||
      amount < MINIMUM_WITHDRAWAL
    ) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Minimal penarikan adalah Rp50.000 dan nominal harus berupa bilangan bulat.",
        },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        bankName: true,
        bankAccountNumber: true,
        bankAccountName: true,
      },
    });

    if (
      !user?.bankName?.trim() ||
      !user?.bankAccountNumber?.trim() ||
      !user?.bankAccountName?.trim()
    ) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Lengkapi nama bank, nomor rekening, dan nama pemilik rekening di pengaturan profil terlebih dahulu.",
        },
        { status: 400 }
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      // Kunci baris member agar dua pengajuan bersamaan
      // tidak menggunakan saldo yang sama.
      await tx.$queryRaw`
        SELECT "id"
        FROM public."User"
        WHERE "id" = ${userId}
        FOR UPDATE
      `;

      const [
        commissionResult,
        royaltyResult,
        monthlyBonusResult,
        voucherUsedResult,
        voucherReserveResult,
        pendingExpiredVoucherResult,
        withdrawalResult,
      ] = await Promise.all([
        tx.commission.aggregate({
          where: { agentId: userId },
          _sum: { amount: true },
        }),

        tx.yearlyRoyaltyDistribution.aggregate({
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

        tx.monthlyPersonalBonus.aggregate({
          where: { userId },
          _sum: { amount: true },
        }),

        tx.personalBonusVoucher.aggregate({
          where: { userId },
          _sum: { usedDiscountAmount: true },
        }),

        tx.personalBonusVoucher.aggregate({
          where: {
            userId,
            isActive: true,
            OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
          },
          _sum: { reservedDiscountAmount: true },
        }),

        tx.personalBonusVoucherUsage.aggregate({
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

        tx.withdrawal.aggregate({
          where: {
            userId,
            status: { in: COUNTED_WITHDRAWAL_STATUSES },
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
      const totalBonus = totalKomisi + totalRoyalty + totalMonthlyPersonalBonus;

      const totalPenarikan =
        withdrawalResult._sum.amount ?? 0;

      const saldoTersedia =
        totalBonus - totalPenarikan - totalVoucherDiscountUsed - totalVoucherDiscountReserved;

      if (amount > saldoTersedia) {
        return {
          success: false as const,
          status: 400,
          message: `Saldo tidak mencukupi. Saldo tersedia Rp${saldoTersedia.toLocaleString("id-ID")}.`,
        };
      }

      const bankName = user.bankName?.trim();
      const bankAccountNumber =
        user.bankAccountNumber?.trim();
      const bankAccountName =
        user.bankAccountName?.trim();

      if (!bankName || !bankAccountNumber || !bankAccountName) {
        throw new Error("Data rekening bank belum lengkap.");
      }

      const withdrawal = await tx.withdrawal.create({
        data: {
          id: randomUUID(),
          userId,
          amount,
          status: "PENDING",
          bankName,
          bankAccountNumber,
          bankAccountName,
        },
        select: {
          id: true,
          amount: true,
          status: true,
          bankName: true,
          bankAccountNumber: true,
          bankAccountName: true,
          createdAt: true,
        },
      });

      return {
        success: true as const,
        withdrawal,
        saldoTersedia: saldoTersedia - amount,
      };
    });

    if (!result.success) {
      return NextResponse.json(
        {
          success: false,
          message: result.message,
        },
        { status: result.status }
      );
    }

    return NextResponse.json({
      success: true,
      message:
        "Pengajuan penarikan berhasil dikirim dan menunggu verifikasi admin.",
      data: {
        withdrawal: result.withdrawal,
        saldoTersedia: result.saldoTersedia,
      },
    });
  } catch (error) {
    console.error("Gagal mengajukan penarikan:", error);

    return NextResponse.json(
      {
        success: false,
        message:
          "Pengajuan penarikan gagal diproses. Silakan coba kembali.",
      },
      { status: 500 }
    );
  }
}