import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/modules/database/server/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function authorized(request: NextRequest) {
  const expected = process.env.CRON_SECRET ?? "";
  const provided = request.headers.get("authorization") ?? "";
  if (expected.length < 32) return false;
  const expectedBytes = Buffer.from(`Bearer ${expected}`);
  const providedBytes = Buffer.from(provided);
  if (providedBytes.length !== expectedBytes.length) return false;
  return timingSafeEqual(providedBytes, expectedBytes);
}

/**
 * Dipanggil scheduler hosting secara periodik dengan:
 * Authorization: Bearer <CRON_SECRET>
 *
 * Tidak menghapus data order. Hanya menandai order/pembelian yang melewati
 * batas 24 jam dan melepaskan reservasi yang masih aktif.
 */
export async function POST(request: NextRequest) {
  if (!authorized(request)) {
    return NextResponse.json({ success: false, message: "Unauthorized." }, { status: 401 });
  }

  const now = new Date();
  const cutoff = new Date(now.getTime() - 24 * 60 * 60 * 1000);

  try {
    const expiredCandidates = await prisma.order.findMany({
      where: { status: "PENDING_QRIS", createdAt: { lte: cutoff } },
      select: { id: true },
      orderBy: { createdAt: "asc" },
      take: 100,
    });

    let expiredOrders = 0;
    for (const candidate of expiredCandidates) {
      const didExpire = await prisma.$transaction(async (tx) => {
        const result = await tx.order.updateMany({
          where: { id: candidate.id, status: "PENDING_QRIS", createdAt: { lte: cutoff } },
          data: {
            status: "EXPIRED",
            notes: "Pesanan kedaluwarsa otomatis setelah 24 jam tanpa pembayaran.",
          },
        });
        if (result.count !== 1) return false;

        await tx.agentQuotaReservation.updateMany({
          where: { orderId: candidate.id, status: "RESERVED" },
          data: { status: "RELEASED", resolvedAt: now },
        });
        await tx.agentContract.updateMany({
          where: { paymentOrderId: candidate.id, status: "PENDING" },
          data: { status: "CANCELLED" },
        });

        const voucherUsage = await tx.personalBonusVoucherUsage.findUnique({
          where: { orderId: candidate.id },
          select: { id: true, voucherId: true, discountAmount: true, status: true },
        });
        if (voucherUsage?.status === "RESERVED") {
          const released = await tx.personalBonusVoucherUsage.updateMany({
            where: { id: voucherUsage.id, status: "RESERVED" },
            data: { status: "RELEASED" },
          });
          if (released.count === 1) {
            await tx.personalBonusVoucher.updateMany({
              where: {
                id: voucherUsage.voucherId,
                reservedDiscountAmount: { gte: voucherUsage.discountAmount },
              },
              data: { reservedDiscountAmount: { decrement: voucherUsage.discountAmount } },
            });
          }
        }
        return true;
      });
      if (didExpire) expiredOrders += 1;
    }

    const expiredPointPurchases = await prisma.pointPurchase.updateMany({
      where: { status: "PENDING", createdAt: { lte: cutoff } },
      data: {
        status: "EXPIRED",
        rejectionReason: "Pembelian poin kedaluwarsa otomatis setelah 24 jam tanpa pembayaran.",
      },
    });

    return NextResponse.json({
      success: true,
      processedAt: now.toISOString(),
      expiredOrders,
      expiredPointPurchases: expiredPointPurchases.count,
      scannedOrders: expiredCandidates.length,
      limit: 100,
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Autopilot order expiry job failed:", error);
    return NextResponse.json({ success: false, message: "Proses kedaluwarsa pesanan gagal." }, { status: 500 });
  }
}
