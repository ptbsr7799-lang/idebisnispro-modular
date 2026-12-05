import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { prisma } from "@/modules/database/server/prisma";
import { SESSION_COOKIE, verifySessionToken } from "@/modules/authentication/server/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type RouteContext = { params: Promise<{ purchaseId: string }> };

async function getMemberId(request: NextRequest) {
  const session = verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value);
  if (!session) return null;
  const user = await prisma.user.findUnique({ where: { id: session.userId }, select: { id: true, role: true } });
  return user?.role === "USER" ? user.id : null;
}

async function creditPaidPointPurchase(input: {
  id: string;
  userId: string;
  points: number;
  packageName: string;
  transactionStatus: string;
}) {
  const now = new Date();
  return prisma.$transaction(async (tx) => {
    // Kunci user dan klaim status PENDING agar webhook dan pengecekan browser
    // tidak mungkin menambahkan saldo dua kali untuk transaksi yang sama.
    await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${input.userId} FOR UPDATE`;
    const claimed = await tx.pointPurchase.updateMany({
      where: { id: input.id, status: "PENDING" },
      data: {
        status: "PAID",
        verifiedBy: "MIDTRANS",
        verifiedAt: now,
        midtransTransactionStatus: input.transactionStatus,
        midtransPaidAt: now,
        midtransLastNotificationAt: now,
      },
    });
    if (claimed.count !== 1) return false;

    const wallet = await tx.pointWallet.upsert({
      where: { userId: input.userId },
      create: { id: randomUUID(), userId: input.userId, purchasedBalance: input.points },
      update: { purchasedBalance: { increment: input.points } },
    });
    await tx.pointTransaction.create({
      data: {
        id: randomUUID(),
        userId: input.userId,
        walletId: wallet.id,
        type: "PURCHASE",
        bucket: "PURCHASED",
        delta: input.points,
        description: "Pembelian " + input.packageName,
        referenceId: input.id,
      },
    });
    return true;
  });
}

export async function GET(request: NextRequest, context: RouteContext) {
  try {
    const userId = await getMemberId(request);
    if (!userId) return NextResponse.json({ success: false, message: "Silakan login sebagai anggota." }, { status: 401 });
    const { purchaseId } = await context.params;
    const purchase = await prisma.pointPurchase.findFirst({
      where: { id: purchaseId, userId },
      select: {
        id: true, userId: true, status: true, points: true, amount: true, packageName: true,
        paymentMethod: true, midtransToken: true, rejectionReason: true,
        midtransTransactionId: true, midtransTransactionStatus: true, midtransPaymentType: true, midtransPaidAt: true,
      },
    });
    if (!purchase) return NextResponse.json({ success: false, message: "Pesanan poin tidak ditemukan." }, { status: 404 });

    // Webhook Midtrans tidak dapat menjangkau server localhost saat pengujian.
    // Karena itu, cocokkan status langsung ke Get Status API sebelum memperbarui saldo.
    if (purchase.status === "PENDING" && purchase.paymentMethod !== "MANUAL_QRIS" && purchase.midtransToken) {
      const serverKey = process.env.MIDTRANS_SERVER_KEY;
      if (serverKey) {
        const production = process.env.MIDTRANS_IS_PRODUCTION === "true";
        const apiBase = production ? "https://api.midtrans.com" : "https://api.sandbox.midtrans.com";
        const statusResponse = await fetch(`${apiBase}/v2/${encodeURIComponent(purchase.id)}/status`, {
          method: "GET",
          headers: {
            Authorization: `Basic ${Buffer.from(`${serverKey}:`).toString("base64")}`,
            Accept: "application/json",
            "Content-Type": "application/json",
          },
          cache: "no-store",
        });

        if (statusResponse.ok) {
          const providerStatus = await statusResponse.json().catch(() => null);
          const providerOrderId = typeof providerStatus?.order_id === "string" ? providerStatus.order_id : "";
          const grossAmount = Number(providerStatus?.gross_amount);
          const transactionStatus = typeof providerStatus?.transaction_status === "string" ? providerStatus.transaction_status : "";
          const fraudStatus = typeof providerStatus?.fraud_status === "string" ? providerStatus.fraud_status : null;
          const validPayment = providerOrderId === purchase.id &&
            Number.isFinite(grossAmount) && grossAmount === purchase.amount &&
            (!providerStatus?.currency || providerStatus.currency === "IDR");

          if (validPayment) {
            const isPaid = (transactionStatus === "settlement" || transactionStatus === "capture") &&
              (!fraudStatus || fraudStatus === "accept");
            const now = new Date();
            await prisma.pointPurchase.update({
              where: { id: purchase.id },
              data: {
                midtransTransactionId: typeof providerStatus?.transaction_id === "string" ? providerStatus.transaction_id : undefined,
                midtransTransactionStatus: transactionStatus || undefined,
                midtransPaymentType: typeof providerStatus?.payment_type === "string" ? providerStatus.payment_type : undefined,
                midtransPaidAt: isPaid ? now : undefined,
                midtransLastNotificationAt: now,
              },
            });

            if (isPaid) {
              await creditPaidPointPurchase({
                id: purchase.id,
                userId: purchase.userId,
                points: purchase.points,
                packageName: purchase.packageName,
                transactionStatus,
              });
            }
          } else {
            console.warn("Respons Get Status Midtrans tidak cocok dengan pembelian poin:", purchase.id);
          }
        } else {
          console.warn("Midtrans Get Status API mengembalikan HTTP", statusResponse.status, "untuk pembelian poin", purchase.id);
        }
      }
    }

    const latest = await prisma.pointPurchase.findFirst({
      where: { id: purchase.id, userId },
      select: {
        id: true, status: true, points: true, packageName: true, rejectionReason: true,
        midtransTransactionStatus: true, midtransPaymentType: true, midtransPaidAt: true,
      },
    });
    if (!latest) return NextResponse.json({ success: false, message: "Pesanan poin tidak ditemukan." }, { status: 404 });
    return NextResponse.json({
      success: true, purchaseId: latest.id, status: latest.status, points: latest.points,
      packageName: latest.packageName, rejectionReason: latest.rejectionReason,
      transactionStatus: latest.midtransTransactionStatus, paymentType: latest.midtransPaymentType, paidAt: latest.midtransPaidAt,
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Gagal membaca status pembelian poin:", error);
    return NextResponse.json({ success: false, message: "Status pembelian poin belum dapat dibaca." }, { status: 500 });
  }
}

export async function POST(request: NextRequest, context: RouteContext) {
  let purchaseId = "";
  let userId: string | null = null;
  let lockAt: Date | null = null;
  try {
    userId = await getMemberId(request);
    if (!userId) return NextResponse.json({ success: false, message: "Silakan login sebagai anggota." }, { status: 401 });
    purchaseId = (await context.params).purchaseId;

    const purchase = await prisma.pointPurchase.findFirst({
      where: { id: purchaseId, userId },
      include: { user: { select: { name: true, email: true, phone: true } } },
    });
    if (!purchase) return NextResponse.json({ success: false, message: "Pesanan poin tidak ditemukan." }, { status: 404 });
    if (purchase.status !== "PENDING") return NextResponse.json({ success: false, message: "Status pembelian poin tidak dapat dibayar." }, { status: 409 });
    if (purchase.paymentMethod === "MANUAL_QRIS" || purchase.proofUrl) return NextResponse.json({ success: false, message: "Pembelian ini sudah menggunakan QRIS manual." }, { status: 409 });
    if (purchase.createdAt.getTime() <= Date.now() - 24 * 60 * 60 * 1000) {
      await prisma.pointPurchase.updateMany({
        where: { id: purchase.id, status: "PENDING" },
        data: { status: "EXPIRED", rejectionReason: "Batas pembayaran 24 jam telah berakhir." },
      });
      return NextResponse.json({ success: false, message: "Batas waktu pembayaran telah berakhir. Buat pesanan poin baru." }, { status: 409 });
    }
    if (purchase.midtransRedirectUrl && purchase.midtransToken) {
      return NextResponse.json({ success: true, redirectUrl: purchase.midtransRedirectUrl, reused: true });
    }

    const serverKey = process.env.MIDTRANS_SERVER_KEY;
    if (!serverKey) return NextResponse.json({ success: false, message: "Konfigurasi MIDTRANS_SERVER_KEY belum tersedia di server." }, { status: 503 });
    const endpoint = process.env.MIDTRANS_IS_PRODUCTION === "true"
      ? "https://app.midtrans.com/snap/v1/transactions"
      : "https://app.sandbox.midtrans.com/snap/v1/transactions";
    const appUrl = (process.env.NEXT_PUBLIC_APP_URL || request.nextUrl.origin).replace(/\/$/, "");
    const returnUrl = `${appUrl}/tools-bisnis/bmc-validasi?point_purchase_id=${encodeURIComponent(purchase.id)}`;

    lockAt = new Date();
    const staleLock = new Date(Date.now() - 2 * 60 * 1000);
    const lock = await prisma.pointPurchase.updateMany({
      where: {
        id: purchase.id, userId, status: "PENDING", proofUrl: null, midtransToken: null,
        AND: [
          { OR: [{ paymentMethod: "MIDTRANS" }, { paymentMethod: null }] },
          { OR: [{ midtransRequestLockedAt: null }, { midtransRequestLockedAt: { lt: staleLock } }] },
        ],
      },
      data: { paymentMethod: "MIDTRANS", midtransRequestLockedAt: lockAt },
    });
    if (lock.count !== 1) {
      const latest = await prisma.pointPurchase.findUnique({ where: { id: purchase.id }, select: { midtransToken: true, midtransRedirectUrl: true } });
      if (latest?.midtransToken && latest.midtransRedirectUrl) return NextResponse.json({ success: true, redirectUrl: latest.midtransRedirectUrl, reused: true });
      return NextResponse.json({ success: false, message: "Halaman pembayaran sedang disiapkan. Coba lagi sebentar." }, { status: 409 });
    }

    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(`${serverKey}:`).toString("base64")}`,
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        transaction_details: { order_id: purchase.id, gross_amount: purchase.amount },
        customer_details: {
          first_name: purchase.user.name || "Member IdeBisnisPro",
          email: purchase.user.email,
          ...(purchase.user.phone ? { phone: purchase.user.phone } : {}),
        },
        callbacks: { finish: returnUrl, unfinish: returnUrl, error: returnUrl },
      }),
      cache: "no-store",
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || typeof result.token !== "string" || typeof result.redirect_url !== "string") {
      console.error("Midtrans Snap point purchase failed:", response.status, result.error_messages || result.status_message || "Unknown error");
      await prisma.pointPurchase.updateMany({
        where: { id: purchase.id, midtransToken: null, midtransRequestLockedAt: lockAt },
        data: { midtransRequestLockedAt: null },
      });
      return NextResponse.json({ success: false, message: "Midtrans belum dapat menyiapkan pembayaran poin. Silakan coba kembali." }, { status: 502 });
    }

    await prisma.pointPurchase.updateMany({
      where: { id: purchase.id, userId, midtransToken: null, midtransRequestLockedAt: lockAt },
      data: { midtransToken: result.token, midtransRedirectUrl: result.redirect_url, midtransTransactionStatus: "created", midtransRequestLockedAt: null },
    });
    const saved = await prisma.pointPurchase.findUnique({ where: { id: purchase.id }, select: { midtransRedirectUrl: true } });
    if (!saved?.midtransRedirectUrl) return NextResponse.json({ success: false, message: "Tautan pembayaran belum berhasil disimpan." }, { status: 500 });
    return NextResponse.json({ success: true, redirectUrl: saved.midtransRedirectUrl, reused: false });
  } catch (error) {
    if (purchaseId && userId && lockAt) {
      await prisma.pointPurchase.updateMany({
        where: { id: purchaseId, userId, midtransToken: null, midtransRequestLockedAt: lockAt },
        data: { midtransRequestLockedAt: null },
      }).catch(() => undefined);
    }
    console.error("Gagal membuat pembayaran poin Midtrans:", error);
    return NextResponse.json({ success: false, message: "Tidak dapat menghubungi layanan pembayaran. Silakan coba kembali." }, { status: 500 });
  }
}
