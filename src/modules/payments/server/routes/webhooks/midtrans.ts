import { createHash, randomUUID, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/modules/database/server/prisma";
import { POST as verifyOrderPayment } from "@/modules/payments/server/routes/admin/orders/verify";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function safeEqualHex(left: string, right: string) {
  if (!/^[a-f0-9]{128}$/i.test(left) || !/^[a-f0-9]{128}$/i.test(right)) return false;
  const leftBuffer = Buffer.from(left, "hex");
  const rightBuffer = Buffer.from(right, "hex");
  return leftBuffer.length === rightBuffer.length && timingSafeEqual(leftBuffer, rightBuffer);
}

function amountMatches(grossAmount: string, amount: number) {
  const parsed = Number(grossAmount);
  return Number.isFinite(parsed) && parsed === amount;
}

export async function POST(request: NextRequest) {
  try {
    const signatureSecret = process.env.MIDTRANS_SIGNATURE_KEY;
    if (!signatureSecret) {
      console.error("MIDTRANS_SIGNATURE_KEY belum dikonfigurasi.");
      return NextResponse.json({ success: false }, { status: 503 });
    }

    const notification = await request.json().catch(() => null);
    const orderId = typeof notification?.order_id === "string" ? notification.order_id : "";
    const statusCode = typeof notification?.status_code === "string" ? notification.status_code : String(notification?.status_code ?? "");
    const grossAmount = typeof notification?.gross_amount === "string" ? notification.gross_amount : String(notification?.gross_amount ?? "");
    const receivedSignature = typeof notification?.signature_key === "string" ? notification.signature_key : "";

    if (!orderId || !statusCode || !grossAmount || !receivedSignature) {
      return NextResponse.json({ success: false, message: "Notifikasi tidak lengkap." }, { status: 400 });
    }

    const expectedSignature = createHash("sha512")
      .update(`${orderId}${statusCode}${grossAmount}${signatureSecret}`)
      .digest("hex");
    if (!safeEqualHex(receivedSignature, expectedSignature)) {
      console.warn("Notifikasi Midtrans ditolak karena signature tidak valid.");
      return NextResponse.json({ success: false, message: "Signature tidak valid." }, { status: 401 });
    }

    if (notification.currency && notification.currency !== "IDR") {
      return NextResponse.json({ success: false, message: "Mata uang transaksi tidak valid." }, { status: 400 });
    }

    const transactionStatus = typeof notification.transaction_status === "string" ? notification.transaction_status : "unknown";
    const fraudStatus = typeof notification.fraud_status === "string" ? notification.fraud_status : null;
    const isSuccessfulPayment =
      (transactionStatus === "settlement" || transactionStatus === "capture") &&
      (!fraudStatus || fraudStatus === "accept");
    const isFinalFailure =
      transactionStatus === "expire" ||
      transactionStatus === "cancel" ||
      transactionStatus === "deny" ||
      fraudStatus === "deny";
    const isReversalOrDispute =
      ["refund", "partial_refund", "chargeback", "chargeback_reversal"].includes(transactionStatus) ||
      fraudStatus === "deny";
    const failedStatus = transactionStatus === "deny" || fraudStatus === "deny" ? "REJECTED" : "EXPIRED";
    const transactionId = typeof notification.transaction_id === "string" ? notification.transaction_id : undefined;
    const paymentType = typeof notification.payment_type === "string" ? notification.payment_type : undefined;
    const now = new Date();

    // Order ebook dan paket agen memakai tabel Order.
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      select: { id: true, totalAmount: true, status: true, notes: true, paymentMethod: true },
    });

    if (order) {
      if (order.paymentMethod === "MANUAL_QRIS") return NextResponse.json({ success: false, message: "Notifikasi Midtrans ditolak: order menggunakan QRIS manual." }, { status: 409 });
      if (!amountMatches(grossAmount, order.totalAmount)) {
        console.error("Nominal notifikasi Midtrans tidak cocok untuk order:", orderId);
        return NextResponse.json({ success: false, message: "Nominal transaksi tidak cocok." }, { status: 400 });
      }

      if (order.status === "PAID") {
        await prisma.order.update({
          where: { id: order.id },
          data: {
            midtransTransactionId: transactionId,
            midtransTransactionStatus: transactionStatus,
            midtransPaymentType: paymentType,
            midtransPaidAt: isSuccessfulPayment ? now : undefined,
            midtransLastNotificationAt: now,
            notes: isReversalOrDispute
              ? [order.notes, `Notifikasi Midtrans ${transactionStatus} diterima setelah pembayaran tercatat lunas. Wajib pemeriksaan admin; status dan akses tidak diubah otomatis.`].filter(Boolean).join("\n")
              : undefined,
          },
        });
        return NextResponse.json({
          success: true,
          received: true,
          paid: true,
          duplicate: true,
          requiresManualReview: isReversalOrDispute,
        });
      }

      await prisma.order.update({
        where: { id: order.id },
        data: {
          midtransTransactionId: transactionId,
          midtransTransactionStatus: transactionStatus,
          midtransPaymentType: paymentType,
          midtransPaidAt: isSuccessfulPayment ? now : undefined,
          midtransLastNotificationAt: now,
        },
      });

      if (isFinalFailure) {
        const failedUpdate = await prisma.order.updateMany({
          where: { id: orderId, status: { in: ["PENDING_QRIS", "WAITING_ADMIN_VERIFICATION"] } },
          data: {
            status: failedStatus,
            notes: `Pembayaran Midtrans berakhir dengan status ${transactionStatus}.`,
          },
        });

        if (failedUpdate.count === 1) {
          await prisma.agentQuotaReservation.updateMany({
            where: { orderId, status: "RESERVED" },
            data: { status: "RELEASED", resolvedAt: now },
          });
          await prisma.agentContract.updateMany({
            where: { paymentOrderId: orderId, status: "PENDING" },
            data: { status: "CANCELLED" },
          });

          const personalUsage = await prisma.personalBonusVoucherUsage.findUnique({
            where: { orderId },
            select: { id: true, voucherId: true, discountAmount: true, status: true },
          });
          if (personalUsage?.status === "RESERVED") {
            const released = await prisma.personalBonusVoucherUsage.updateMany({
              where: { id: personalUsage.id, status: "RESERVED" },
              data: { status: "RELEASED" },
            });
            if (released.count === 1) {
              await prisma.personalBonusVoucher.updateMany({
                where: {
                  id: personalUsage.voucherId,
                  reservedDiscountAmount: { gte: personalUsage.discountAmount },
                },
                data: { reservedDiscountAmount: { decrement: personalUsage.discountAmount } },
              });
            }
          }
        }
        return NextResponse.json({ success: true, received: true, failed: true });
      }

      if (!isSuccessfulPayment) {
        return NextResponse.json({ success: true, received: true });
      }

      if (order.status !== "PENDING_QRIS" && order.status !== "WAITING_ADMIN_VERIFICATION") {
        await prisma.order.updateMany({
          where: { id: orderId, status: { in: ["EXPIRED", "REJECTED"] } },
          data: {
            status: "WAITING_ADMIN_VERIFICATION",
            notes: "Pembayaran Midtrans diterima setelah order berakhir; perlu rekonsiliasi admin.",
          },
        });
        return NextResponse.json({ success: true, received: true, requiresManualReview: true });
      }

      const serverKey = process.env.MIDTRANS_SERVER_KEY;
      if (!serverKey) {
        console.error("MIDTRANS_SERVER_KEY belum dikonfigurasi untuk pemrosesan pembayaran.");
        return NextResponse.json({ success: false }, { status: 503 });
      }

      // Jalankan transaksi bisnis existing: akses ebook, kontrak agen,
      // voucher, kuota, bonus, dan komisi referral.
      const internalRequest = new NextRequest(new URL("/api/admin/orders/verify", request.url), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-idebisnispro-payment-key": serverKey,
        },
        body: JSON.stringify({ orderId }),
      });
      const verificationResponse = await verifyOrderPayment(internalRequest);
      const verificationResult = await verificationResponse.json().catch(() => null);

      if (verificationResponse.ok && verificationResult?.success) {
        return NextResponse.json({ success: true, paid: true });
      }

      const latestOrder = await prisma.order.findUnique({ where: { id: orderId }, select: { status: true } });
      if (latestOrder?.status === "PAID") {
        return NextResponse.json({ success: true, paid: true, duplicate: true });
      }

      if (verificationResponse.status >= 500 || verificationResponse.status === 401 || verificationResponse.status === 403) {
        console.error("Pemrosesan pembayaran Midtrans belum berhasil:", verificationResponse.status, verificationResult?.message);
        return NextResponse.json({ success: false, message: "Pembayaran diterima tetapi pemrosesan internal perlu diulang." }, { status: 500 });
      }

      await prisma.order.updateMany({
        where: { id: orderId, status: { in: ["PENDING_QRIS", "WAITING_ADMIN_VERIFICATION"] } },
        data: {
          status: "WAITING_ADMIN_VERIFICATION",
          notes: `Pembayaran Midtrans diterima; perlu pemeriksaan admin: ${verificationResult?.message || "validasi bisnis belum terpenuhi"}`,
        },
      });
      return NextResponse.json({ success: true, received: true, requiresManualReview: true });
    }

    // Pembelian poin memakai tabel terpisah, sehingga saldo hanya ditambah
    // di transaksi database yang mengunci user dan mengklaim status PENDING.
    const purchase = await prisma.pointPurchase.findUnique({
      where: { id: orderId },
      select: { id: true, userId: true, amount: true, points: true, packageName: true, status: true, rejectionReason: true, paymentMethod: true },
    });
    if (!purchase) {
      return NextResponse.json({ success: false, message: "Order atau pembelian poin tidak ditemukan." }, { status: 404 });
    }
    if (purchase.paymentMethod === "MANUAL_QRIS") return NextResponse.json({ success: false, message: "Notifikasi Midtrans ditolak: pembelian menggunakan QRIS manual." }, { status: 409 });
    if (!amountMatches(grossAmount, purchase.amount)) {
      console.error("Nominal notifikasi Midtrans tidak cocok untuk pembelian poin:", orderId);
      return NextResponse.json({ success: false, message: "Nominal transaksi tidak cocok." }, { status: 400 });
    }

    if (purchase.status === "PAID") {
      await prisma.pointPurchase.update({
        where: { id: purchase.id },
        data: {
          midtransTransactionId: transactionId,
          midtransTransactionStatus: transactionStatus,
          midtransPaymentType: paymentType,
          midtransPaidAt: isSuccessfulPayment ? now : undefined,
          midtransLastNotificationAt: now,
          rejectionReason: isReversalOrDispute
            ? [purchase.rejectionReason, `Notifikasi Midtrans ${transactionStatus} diterima setelah pembelian tercatat lunas. Wajib pemeriksaan admin; saldo tidak diubah otomatis.`].filter(Boolean).join("\n")
            : undefined,
        },
      });
      return NextResponse.json({
        success: true,
        paid: true,
        duplicate: true,
        requiresManualReview: isReversalOrDispute,
      });
    }

    await prisma.pointPurchase.update({
      where: { id: purchase.id },
      data: {
        midtransTransactionId: transactionId,
        midtransTransactionStatus: transactionStatus,
        midtransPaymentType: paymentType,
        midtransPaidAt: isSuccessfulPayment ? now : undefined,
        midtransLastNotificationAt: now,
      },
    });

    if (isFinalFailure) {
      await prisma.pointPurchase.updateMany({
        where: { id: purchase.id, status: "PENDING" },
        data: {
          status: failedStatus,
          rejectionReason: `Pembayaran Midtrans berakhir dengan status ${transactionStatus}.`,
        },
      });
      return NextResponse.json({ success: true, received: true, failed: true });
    }

    if (!isSuccessfulPayment) {
      return NextResponse.json({ success: true, received: true });
    }

    if (purchase.status !== "PENDING") {
      await prisma.pointPurchase.updateMany({
        where: { id: purchase.id, status: { in: ["EXPIRED", "REJECTED"] } },
        data: {
          status: "PENDING",
          rejectionReason: "Pembayaran Midtrans diterima setelah pesanan berakhir; perlu rekonsiliasi admin.",
        },
      });
      return NextResponse.json({ success: true, received: true, requiresManualReview: true });
    }

    const credited = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${purchase.userId} FOR UPDATE`;
      const claimed = await tx.pointPurchase.updateMany({
        where: { id: purchase.id, status: "PENDING" },
        data: {
          status: "PAID",
          verifiedBy: "MIDTRANS",
          verifiedAt: now,
          midtransTransactionStatus: transactionStatus,
          midtransPaidAt: now,
          midtransLastNotificationAt: now,
        },
      });
      if (claimed.count !== 1) return false;

      const wallet = await tx.pointWallet.upsert({
        where: { userId: purchase.userId },
        create: { id: randomUUID(), userId: purchase.userId, purchasedBalance: purchase.points },
        update: { purchasedBalance: { increment: purchase.points } },
      });
      await tx.pointTransaction.create({
        data: {
          id: randomUUID(),
          userId: purchase.userId,
          walletId: wallet.id,
          type: "PURCHASE",
          bucket: "PURCHASED",
          delta: purchase.points,
          description: "Pembelian " + purchase.packageName,
          referenceId: purchase.id,
        },
      });
      return true;
    });

    return NextResponse.json({ success: true, paid: credited, duplicate: !credited });
  } catch (error) {
    console.error("Webhook Midtrans gagal diproses:", error);
    return NextResponse.json({ success: false, message: "Notifikasi belum dapat diproses." }, { status: 500 });
  }
}
