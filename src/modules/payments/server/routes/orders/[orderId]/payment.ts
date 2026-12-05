import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/modules/database/server/prisma";
import { POST as verifyOrderPayment } from "@/modules/payments/server/routes/admin/orders/verify";
import {
  SESSION_COOKIE,
  verifySessionToken,
} from "@/modules/authentication/server/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ orderId: string }>;
};

async function getSessionUserId(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const session = verifySessionToken(token);
  return session?.userId ?? null;
}

function redactMidtransSecrets(value: string, serverKey: string) {
  const secrets = [
    serverKey,
    process.env.MIDTRANS_CLIENT_KEY,
    process.env.MIDTRANS_SIGNATURE_KEY,
  ].filter((secret): secret is string => Boolean(secret));

  return secrets.reduce(
    (safe, secret) => safe.split(secret).join("[REDACTED]"),
    value,
  );
}

export async function GET(request: NextRequest, context: RouteContext) {
  try {
    const userId = await getSessionUserId(request);
    if (!userId) {
      return NextResponse.json({ success: false, message: "Silakan login terlebih dahulu." }, { status: 401 });
    }

    const { orderId } = await context.params;
    const order = await prisma.order.findFirst({
      where: { id: orderId, userId },
      select: {
        id: true,
        status: true,
        totalAmount: true,
        paymentMethod: true,
        midtransToken: true,
        midtransTransactionStatus: true,
        midtransPaymentType: true,
        midtransPaidAt: true,
      },
    });

    if (!order) {
      return NextResponse.json({ success: false, message: "Pesanan tidak ditemukan." }, { status: 404 });
    }

    // Status PAID sudah final di database. Jangan meminta status provider lagi.
    if (order.status !== "PAID" && order.paymentMethod !== "MANUAL_QRIS" && order.midtransToken) {
      const serverKey = process.env.MIDTRANS_SERVER_KEY;
      if (serverKey) {
        const production = process.env.MIDTRANS_IS_PRODUCTION === "true";
        const apiBase = production
          ? "https://api.midtrans.com"
          : "https://api.sandbox.midtrans.com";
        const statusResponse = await fetch(
          `${apiBase}/v2/${encodeURIComponent(order.id)}/status`,
          {
            method: "GET",
            headers: {
              Authorization: `Basic ${Buffer.from(`${serverKey}:`).toString("base64")}`,
              Accept: "application/json",
              "Content-Type": "application/json",
            },
            cache: "no-store",
          },
        );

        if (statusResponse.ok) {
          const providerStatus = await statusResponse.json().catch(() => null);
          const providerOrderId = typeof providerStatus?.order_id === "string" ? providerStatus.order_id : "";
          const grossAmount = Number(providerStatus?.gross_amount);
          const transactionStatus = typeof providerStatus?.transaction_status === "string"
            ? providerStatus.transaction_status
            : "";
          const fraudStatus = typeof providerStatus?.fraud_status === "string"
            ? providerStatus.fraud_status
            : null;

          // Jangan pernah mengaktifkan akses berdasarkan status browser saja.
          // Cocokkan identitas pesanan, nominal, dan mata uang dari respons API Midtrans.
          if (
            providerOrderId === order.id &&
            Number.isFinite(grossAmount) &&
            grossAmount === order.totalAmount &&
            (!providerStatus?.currency || providerStatus.currency === "IDR")
          ) {
            const isPaid = (transactionStatus === "settlement" || transactionStatus === "capture") &&
              (!fraudStatus || fraudStatus === "accept");
            const transactionId = typeof providerStatus?.transaction_id === "string"
              ? providerStatus.transaction_id
              : undefined;
            const paymentType = typeof providerStatus?.payment_type === "string"
              ? providerStatus.payment_type
              : undefined;
            const paidAt = isPaid ? new Date() : undefined;

            await prisma.order.update({
              where: { id: order.id },
              data: {
                midtransTransactionId: transactionId,
                midtransTransactionStatus: transactionStatus || undefined,
                midtransPaymentType: paymentType,
                midtransPaidAt: paidAt,
                midtransLastNotificationAt: new Date(),
              },
            });

            if (isPaid) {
              const internalRequest = new NextRequest(
                new URL("/api/admin/orders/verify", request.url),
                {
                  method: "POST",
                  headers: {
                    "Content-Type": "application/json",
                    "x-idebisnispro-payment-key": serverKey,
                  },
                  body: JSON.stringify({ orderId: order.id }),
                },
              );
              const verificationResponse = await verifyOrderPayment(internalRequest);
              const verificationResult = await verificationResponse.json().catch(() => null);
              if (!verificationResponse.ok || !verificationResult?.success) {
                console.error(
                  "Konfirmasi status Midtrans melalui Get Status API belum berhasil:",
                  verificationResponse.status,
                  verificationResult?.message || "Verifikasi internal gagal.",
                );
              }
            }
          } else {
            console.warn("Respons Get Status Midtrans tidak cocok dengan order IdeBisnisPro:", order.id);
          }
        } else {
          // Tidak menggagalkan tampilan checkout; webhook tetap dapat memproses notifikasi.
          console.warn("Midtrans Get Status API mengembalikan HTTP", statusResponse.status, "untuk order", order.id);
        }
      }
    }

    const latestOrder = await prisma.order.findFirst({
      where: { id: order.id, userId },
      select: {
        id: true,
        status: true,
        midtransTransactionStatus: true,
        midtransPaymentType: true,
        midtransPaidAt: true,
      },
    });

    return NextResponse.json({
      success: true,
      orderId: latestOrder!.id,
      status: latestOrder!.status,
      transactionStatus: latestOrder!.midtransTransactionStatus,
      paymentType: latestOrder!.midtransPaymentType,
      paidAt: latestOrder!.midtransPaidAt,
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Gagal membaca status pembayaran:", error);
    return NextResponse.json({ success: false, message: "Status pembayaran belum dapat dibaca." }, { status: 500 });
  }
}

export async function POST(request: NextRequest, context: RouteContext) {
  let orderId = "";
  let userId: string | null = null;
  let lockAt: Date | null = null;

  try {
    userId = await getSessionUserId(request);
    if (!userId) {
      return NextResponse.json({ success: false, message: "Silakan login terlebih dahulu." }, { status: 401 });
    }

    const params = await context.params;
    orderId = params.orderId;

    const order = await prisma.order.findFirst({
      where: { id: orderId, userId },
      include: {
        user: { select: { name: true, email: true, phone: true } },
        items: { include: { ebook: { select: { slug: true } } } },
      },
    });

    if (!order) {
      return NextResponse.json({ success: false, message: "Pesanan tidak ditemukan." }, { status: 404 });
    }

    if (order.paymentMethod === "MANUAL_QRIS" || order.proofImageUrl) return NextResponse.json({ success: false, message: "Pesanan ini sudah menggunakan QRIS manual." }, { status: 409 });
    if (order.status !== "PENDING_QRIS" && order.status !== "WAITING_ADMIN_VERIFICATION") {
      return NextResponse.json({ success: false, message: "Status pesanan tidak dapat dibayar." }, { status: 409 });
    }

    if (order.createdAt.getTime() <= Date.now() - 24 * 60 * 60 * 1000) {
      return NextResponse.json({ success: false, message: "Batas waktu pembayaran pesanan telah berakhir." }, { status: 409 });
    }

    if (order.midtransRedirectUrl && order.midtransToken) {
      return NextResponse.json({ success: true, redirectUrl: order.midtransRedirectUrl, reused: true });
    }

    const serverKey = process.env.MIDTRANS_SERVER_KEY;
    if (!serverKey) {
      return NextResponse.json({ success: false, message: "Konfigurasi MIDTRANS_SERVER_KEY belum tersedia di server." }, { status: 503 });
    }

    const production = process.env.MIDTRANS_IS_PRODUCTION === "true";
    const endpoint = production
      ? "https://app.midtrans.com/snap/v1/transactions"
      : "https://app.sandbox.midtrans.com/snap/v1/transactions";

    const appUrl = (process.env.NEXT_PUBLIC_APP_URL || request.nextUrl.origin).replace(/\/$/, "");
    const ebookSlug = order.items[0]?.ebook?.slug;
    const returnUrl = ebookSlug
      ? `${appUrl}/checkout/ebook/${encodeURIComponent(ebookSlug)}?order_id=${encodeURIComponent(order.id)}`
      : `${appUrl}/?order_id=${encodeURIComponent(order.id)}`;

    lockAt = new Date();
    const staleLock = new Date(Date.now() - 2 * 60 * 1000);
    const lock = await prisma.order.updateMany({
      where: {
        id: order.id,
        userId,
        status: order.status,
        proofImageUrl: null,
        midtransToken: null,
        AND: [
          { OR: [{ paymentMethod: "MIDTRANS" }, { paymentMethod: null }] },
          { OR: [{ midtransRequestLockedAt: null }, { midtransRequestLockedAt: { lt: staleLock } }] },
        ],
      },
      data: { paymentMethod: "MIDTRANS", midtransRequestLockedAt: lockAt },
    });

    if (lock.count !== 1) {
      const latest = await prisma.order.findUnique({
        where: { id: order.id },
        select: { midtransToken: true, midtransRedirectUrl: true },
      });
      if (latest?.midtransToken && latest.midtransRedirectUrl) {
        return NextResponse.json({ success: true, redirectUrl: latest.midtransRedirectUrl, reused: true });
      }
      return NextResponse.json({ success: false, message: "Halaman pembayaran sedang disiapkan. Tunggu sebentar lalu coba lagi." }, { status: 409 });
    }

    const payload = {
      transaction_details: {
        order_id: order.id,
        gross_amount: order.totalAmount,
      },
      customer_details: {
        first_name: order.user.name || "Pelanggan IdeBisnisPro",
        email: order.user.email,
        ...(order.user.phone ? { phone: order.user.phone } : {}),
      },
      callbacks: {
        finish: returnUrl,
        unfinish: returnUrl,
        error: returnUrl,
      },
    };

    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(`${serverKey}:`).toString("base64")}`,
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
      cache: "no-store",
    });

    const responseBody = await response.text();
    let result: Record<string, unknown> = {};
    try {
      const parsed: unknown = responseBody ? JSON.parse(responseBody) : {};
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        result = parsed as Record<string, unknown>;
      }
    } catch {
      // Keep the raw response for a sanitized server-side diagnostic below.
    }

    if (!response.ok || typeof result.token !== "string" || typeof result.redirect_url !== "string") {
      const safeBody = redactMidtransSecrets(responseBody, serverKey).slice(0, 1200);
      console.error("Midtrans Snap transaction creation failed:", JSON.stringify({
        status: response.status,
        statusText: response.statusText,
        contentType: response.headers.get("content-type"),
        responseBody: safeBody || "[empty response body]",
      }));

      await prisma.order.updateMany({
        where: { id: order.id, midtransToken: null, midtransRequestLockedAt: lockAt },
        data: { midtransRequestLockedAt: null },
      });
      return NextResponse.json({ success: false, message: "Midtrans belum dapat menyiapkan pembayaran. Silakan coba kembali." }, { status: 502 });
    }

    await prisma.order.updateMany({
      where: { id: order.id, userId, midtransToken: null, midtransRequestLockedAt: lockAt },
      data: {
        midtransToken: result.token,
        midtransRedirectUrl: result.redirect_url,
        midtransTransactionStatus: "created",
        midtransRequestLockedAt: null,
      },
    });

    const saved = await prisma.order.findUnique({
      where: { id: order.id },
      select: { midtransRedirectUrl: true },
    });

    if (!saved?.midtransRedirectUrl) {
      return NextResponse.json({ success: false, message: "Tautan pembayaran belum berhasil disimpan. Silakan muat ulang dan coba kembali." }, { status: 500 });
    }

    return NextResponse.json({ success: true, redirectUrl: saved.midtransRedirectUrl, reused: false });
  } catch (error) {
    if (orderId && userId && lockAt) {
      await prisma.order.updateMany({
        where: { id: orderId, userId, midtransToken: null, midtransRequestLockedAt: lockAt },
        data: { midtransRequestLockedAt: null },
      }).catch(() => undefined);
    }
    console.error("Gagal membuat pembayaran Midtrans:", error);
    return NextResponse.json({ success: false, message: "Tidak dapat menghubungi layanan pembayaran. Silakan coba kembali." }, { status: 500 });
  }
}
