import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/modules/database/server/prisma";
import { requireMemberAccess } from "@/modules/authentication/server/member-access";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const WITHDRAWAL_STATUSES = ["PENDING", "APPROVED", "PAID"];

async function getBonusWallet(tx: Prisma.TransactionClient, userId: string) {
  const now = new Date();
  const [commissions, royalties, monthlyBonuses, withdrawals, vouchers, activeReserve, pendingExpired] =
    await Promise.all([
      tx.commission.aggregate({
        where: { agentId: userId },
        _sum: { amount: true },
      }),
      tx.yearlyRoyaltyDistribution.aggregate({
        where: {
          agentId: userId,
          pool: { is: { distributedAt: { not: null } } },
        },
        _sum: { amount: true },
      }),
      tx.monthlyPersonalBonus.aggregate({
        where: { userId },
        _sum: { amount: true },
      }),
      tx.withdrawal.aggregate({
        where: { userId, status: { in: WITHDRAWAL_STATUSES } },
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
          OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
        },
        _sum: { reservedDiscountAmount: true },
      }),
      tx.personalBonusVoucherUsage.aggregate({
        where: {
          status: "RESERVED",
          voucher: {
            is: {
              userId,
              OR: [{ isActive: false }, { expiresAt: { lte: now } }],
            },
          },
        },
        _sum: { discountAmount: true },
      }),
    ]);

  const earned =
    (commissions._sum.amount ?? 0) +
    (royalties._sum.amount ?? 0) +
    (monthlyBonuses._sum.amount ?? 0);
  const alreadyReserved = withdrawals._sum.amount ?? 0;
  const spentOnVouchers = vouchers._sum.usedDiscountAmount ?? 0;
  const activeVoucherReserve = activeReserve._sum.reservedDiscountAmount ?? 0;
  const pendingInactiveReserve = pendingExpired._sum.discountAmount ?? 0;
  const available = Math.max(
    0,
    earned - alreadyReserved - spentOnVouchers - activeVoucherReserve - pendingInactiveReserve
  );

  return {
    earned,
    available,
    maxVoucherBase: Math.floor(available * 0.5),
    spentOnVouchers,
    reservedForVouchers: activeVoucherReserve + pendingInactiveReserve,
  };
}

export async function GET(request: NextRequest) {
  try {
    const access = await requireMemberAccess(request);
    if (!access.ok) return access.response;

    const [wallet, vouchers] = await Promise.all([
      getBonusWallet(prisma as unknown as Prisma.TransactionClient, access.userId),
      prisma.personalBonusVoucher.findMany({
        where: { userId: access.userId },
        orderBy: { createdAt: "desc" },
        take: 50,
        select: {
          id: true,
          code: true,
          bonusBaseAmount: true,
          discountRate: true,
          maxDiscountAmount: true,
          usedDiscountAmount: true,
          reservedDiscountAmount: true,
          isActive: true,
          expiresAt: true,
          createdAt: true,
        },
      }),
    ]);

    return NextResponse.json(
      { success: true, data: { wallet, vouchers } },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("Gagal memuat voucher bonus pribadi:", error);
    return NextResponse.json(
      { success: false, message: "Data voucher gagal dimuat." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const access = await requireMemberAccess(request);
    if (!access.ok) return access.response;

    const body = await request.json().catch(() => null);
    const bonusBaseAmount = Number(body?.bonusBaseAmount);
    const discountRate = Number(body?.discountRate);
    const expiryDays = body?.expiryDays === undefined ? 30 : Number(body.expiryDays);

    if (!Number.isSafeInteger(bonusBaseAmount) || bonusBaseAmount <= 0) {
      return NextResponse.json(
        { success: false, message: "Nilai dasar voucher harus berupa bilangan bulat positif." },
        { status: 400 }
      );
    }
    if (!Number.isFinite(discountRate) || discountRate < 1 || discountRate > 100) {
      return NextResponse.json(
        { success: false, message: "Persentase diskon harus antara 1% sampai 100%." },
        { status: 400 }
      );
    }
    if (![7, 14, 30, 60, 90].includes(expiryDays)) {
      return NextResponse.json(
        { success: false, message: "Masa berlaku voucher tidak valid." },
        { status: 400 }
      );
    }

    const created = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`
        SELECT "id" FROM "User" WHERE "id" = ${access.userId} FOR UPDATE
      `;

      const wallet = await getBonusWallet(tx, access.userId);
      if (bonusBaseAmount > wallet.maxVoucherBase) {
        throw new Error("VOUCHER_BASE_LIMIT");
      }

      const maxDiscountAmount = Math.floor(bonusBaseAmount * discountRate / 100);
      if (maxDiscountAmount < 1 || maxDiscountAmount > wallet.available) {
        throw new Error("VOUCHER_DISCOUNT_INVALID");
      }

      const now = new Date();
      const expiresAt = new Date(now.getTime() + expiryDays * 24 * 60 * 60 * 1000);
      const code = `BONUS-${randomUUID().replace(/-/g, "").slice(0, 8).toUpperCase()}`;

      return tx.personalBonusVoucher.create({
        data: {
          id: `pbv_${randomUUID()}`,
          userId: access.userId,
          code,
          bonusBaseAmount,
          discountRate,
          maxDiscountAmount,
          reservedDiscountAmount: maxDiscountAmount,
          expiresAt,
        },
        select: {
          id: true,
          code: true,
          bonusBaseAmount: true,
          discountRate: true,
          maxDiscountAmount: true,
          usedDiscountAmount: true,
          reservedDiscountAmount: true,
          isActive: true,
          expiresAt: true,
          createdAt: true,
        },
      });
    }, { maxWait: 10000, timeout: 20000 });

    return NextResponse.json({
      success: true,
      message: "Voucher diskon berhasil dibuat.",
      data: created,
    });
  } catch (error) {
    if (error instanceof Error && error.message === "VOUCHER_BASE_LIMIT") {
      return NextResponse.json(
        { success: false, message: "Nilai dasar voucher melebihi batas 50% dari bonus yang tersedia." },
        { status: 400 }
      );
    }
    if (error instanceof Error && error.message === "VOUCHER_DISCOUNT_INVALID") {
      return NextResponse.json(
        { success: false, message: "Nilai diskon voucher tidak valid atau melebihi saldo bonus tersedia." },
        { status: 400 }
      );
    }
    console.error("Gagal membuat voucher bonus pribadi:", error);
    return NextResponse.json(
      { success: false, message: "Voucher gagal dibuat. Silakan coba kembali." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const access = await requireMemberAccess(request);
    if (!access.ok) return access.response;

    const body = await request.json().catch(() => null);
    const voucherId = typeof body?.voucherId === "string" ? body.voucherId.trim() : "";
    if (!voucherId) {
      return NextResponse.json(
        { success: false, message: "ID voucher tidak valid." },
        { status: 400 }
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`
        SELECT "id" FROM "User" WHERE "id" = ${access.userId} FOR UPDATE
      `;
      await tx.$queryRaw`
        SELECT "id" FROM "PersonalBonusVoucher"
        WHERE "id" = ${voucherId} AND "userId" = ${access.userId}
        FOR UPDATE
      `;
      const voucher = await tx.personalBonusVoucher.findFirst({
        where: { id: voucherId, userId: access.userId },
      });
      if (!voucher) throw new Error("VOUCHER_NOT_FOUND");
      if (!voucher.isActive) return voucher;

      const pending = await tx.personalBonusVoucherUsage.aggregate({
        where: { voucherId, status: "RESERVED" },
        _sum: { discountAmount: true },
      });
      const pendingAmount = pending._sum.discountAmount ?? 0;
      return tx.personalBonusVoucher.update({
        where: { id: voucherId },
        data: {
          isActive: false,
          reservedDiscountAmount: pendingAmount,
        },
      });
    }, { maxWait: 10000, timeout: 20000 });

    return NextResponse.json({
      success: true,
      message: "Voucher dinonaktifkan. Pesanan yang sudah memakai voucher tetap diproses.",
      data: { id: result.id, isActive: result.isActive },
    });
  } catch (error) {
    if (error instanceof Error && error.message === "VOUCHER_NOT_FOUND") {
      return NextResponse.json(
        { success: false, message: "Voucher tidak ditemukan." },
        { status: 404 }
      );
    }
    console.error("Gagal menonaktifkan voucher:", error);
    return NextResponse.json(
      { success: false, message: "Voucher gagal dinonaktifkan." },
      { status: 500 }
    );
  }
}
