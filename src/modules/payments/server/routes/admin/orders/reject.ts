
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/modules/database/server/prisma";

import {
  SESSION_COOKIE,
  verifySessionToken,
} from "@/modules/authentication/server/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    // 1. Verifikasi sesi admin.
    const token = request.cookies.get(SESSION_COOKIE)?.value;
    const session = verifySessionToken(token);

    if (!session) {
      return NextResponse.json(
        {
          success: false,
          message: "Silakan login terlebih dahulu.",
        },
        { status: 401 }
      );
    }

    const admin = await prisma.user.findUnique({
      where: { id: session.userId },
      select: {
        id: true,
        role: true,
      },
    });

    if (!admin || admin.role !== "ADMIN") {
      return NextResponse.json(
        {
          success: false,
          message: "Akses khusus admin.",
        },
        { status: 403 }
      );
    }

    // 2. Validasi input.
    const body = await request.json().catch(() => null);

    const orderId =
      typeof body?.orderId === "string"
        ? body.orderId.trim()
        : "";

    const reason =
      typeof body?.reason === "string"
        ? body.reason.trim()
        : "";

    if (!orderId || orderId.length > 191) {
      return NextResponse.json(
        {
          success: false,
          message: "ID order tidak valid.",
        },
        { status: 400 }
      );
    }

    if (reason.length > 500) {
      return NextResponse.json(
        {
          success: false,
          message: "Alasan penolakan maksimal 500 karakter.",
        },
        { status: 400 }
      );
    }

    // 3. Tolak order, lepaskan reservasi,
    //    dan batalkan kontrak pending dalam satu transaksi.
    const result = await prisma.$transaction(
      async (tx) => {
        const order = await tx.order.findUnique({
          where: { id: orderId },
          select: {
            id: true,
            status: true,
            voucherId: true,
            quotaReservation: {
              select: {
                id: true,
                status: true,
              },
            },
          },
        });

        if (!order) {
          return { kind: "NOT_FOUND" as const };
        }

        if (order.status === "PAID") {
          return { kind: "ALREADY_PAID" as const };
        }

        if (order.status === "REJECTED") {
          return { kind: "ALREADY_REJECTED" as const };
        }

        if (
          order.status !== "PENDING_QRIS" &&
          order.status !== "WAITING_ADMIN_VERIFICATION"
        ) {
          return {
            kind: "INVALID_STATUS" as const,
            status: order.status,
          };
        }

        const now = new Date();

        // Perbarui status order secara bersyarat.
        const updated = await tx.order.updateMany({
          where: {
            id: order.id,
            status: order.status,
          },
          data: {
            status: "REJECTED",
            updatedAt: now,
            notes: reason
              ? `Pembayaran ditolak admin. Alasan: ${reason}`
              : "Pembayaran ditolak oleh admin.",
          },
        });

        if (updated.count !== 1) {
          return { kind: "CONFLICT" as const };
        }

        // Lepaskan reservasi kuota ebook.
        const released =
          await tx.agentQuotaReservation.updateMany({
            where: {
              orderId: order.id,
              status: "RESERVED",
            },
            data: {
              status: "RELEASED",
              resolvedAt: now,
            },
          });

        // Lepaskan reservasi voucher bonus pribadi jika order ditolak.
        const personalUsage = await tx.personalBonusVoucherUsage.findUnique({
          where: { orderId: order.id },
          select: { id: true, voucherId: true, discountAmount: true, status: true },
        });
        if (personalUsage?.status === "RESERVED") {
          await tx.personalBonusVoucherUsage.update({
            where: { id: personalUsage.id },
            data: { status: "RELEASED" },
          });
          const personalVoucher = await tx.personalBonusVoucher.findUnique({
            where: { id: personalUsage.voucherId },
            select: { isActive: true, expiresAt: true },
          });
          if (!personalVoucher?.isActive || (personalVoucher.expiresAt && personalVoucher.expiresAt <= now)) {
            await tx.personalBonusVoucher.updateMany({
              where: {
                id: personalUsage.voucherId,
                reservedDiscountAmount: { gte: personalUsage.discountAmount },
              },
              data: {
                reservedDiscountAmount: { decrement: personalUsage.discountAmount },
              },
            });
          }
        }

        // Batalkan kontrak paket agen yang belum aktif.
        const cancelledContract =
          await tx.agentContract.updateMany({
            where: {
              paymentOrderId: order.id,
              status: "PENDING",
            },
            data: {
              status: "CANCELLED",
            },
          });

        return {
          kind: "SUCCESS" as const,
          orderId: order.id,
          reservationReleased: released.count > 0,
          contractCancelled: cancelledContract.count > 0,
        };
      },
      {
        maxWait: 10000,
        timeout: 20000,
      }
    );

    // 4. Hasil transaksi.
    if (result.kind === "NOT_FOUND") {
      return NextResponse.json(
        {
          success: false,
          message: "Order tidak ditemukan.",
        },
        { status: 404 }
      );
    }

    if (result.kind === "ALREADY_PAID") {
      return NextResponse.json(
        {
          success: false,
          message: "Order sudah dibayar dan tidak dapat ditolak.",
        },
        { status: 409 }
      );
    }

    if (result.kind === "ALREADY_REJECTED") {
      return NextResponse.json(
        {
          success: false,
          message: "Order sudah pernah ditolak.",
        },
        { status: 409 }
      );
    }

    if (result.kind === "INVALID_STATUS") {
      return NextResponse.json(
        {
          success: false,
          message: `Order tidak dapat ditolak dari status ${result.status}.`,
        },
        { status: 409 }
      );
    }

    if (result.kind === "CONFLICT") {
      return NextResponse.json(
        {
          success: false,
          message:
            "Order sedang diproses admin lain. Muat ulang halaman.",
        },
        { status: 409 }
      );
    }

    let message = "Order berhasil ditolak.";

    if (result.contractCancelled) {
      message += " Kontrak paket agen PENDING berhasil dibatalkan.";
    }

    if (result.reservationReleased) {
      message += " Reservasi kuota ebook berhasil dilepaskan.";
    }

    return NextResponse.json({
      success: true,
      message,
      data: result,
    });
  } catch (error) {
    console.error("Penolakan order gagal:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Penolakan order gagal. Periksa log server.",
      },
      { status: 500 }
    );
  }
}
