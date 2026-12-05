
import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/modules/database/server/prisma";
import { getBonusSettings } from "@/modules/referral-policy/server/bonus-settings";
import {
  SESSION_COOKIE,
  verifySessionToken,
} from "@/modules/authentication/server/auth";

export const runtime = "nodejs";

const DAY_MS = 24 * 60 * 60 * 1000;

async function expirePendingOrders(
  tx: Prisma.TransactionClient,
  where: Prisma.OrderWhereInput
) {
  const batasWaktu = new Date(Date.now() - DAY_MS);

  const expiredOrders = await tx.order.findMany({
    where: {
      ...where,
      status: "PENDING_QRIS",
      createdAt: { lte: batasWaktu },
    },
    select: { id: true },
  });

  if (expiredOrders.length === 0) return;

  const orderIds = expiredOrders.map((order) => order.id);

  await tx.order.updateMany({
    where: {
      id: { in: orderIds },
      status: "PENDING_QRIS",
    },
    data: {
      status: "EXPIRED",
      notes:
        "Pesanan otomatis kedaluwarsa setelah 24 jam tanpa pembayaran.",
    },
  });

  const actuallyExpiredOrders = await tx.order.findMany({
    where: {
      id: { in: orderIds },
      status: "EXPIRED",
    },
    select: { id: true },
  });
  const actuallyExpiredIds = actuallyExpiredOrders.map((order) => order.id);
  if (actuallyExpiredIds.length === 0) return;

  await tx.agentQuotaReservation.updateMany({
    where: {
      orderId: { in: actuallyExpiredIds },
      status: "RESERVED",
    },
    data: {
      status: "RELEASED",
      resolvedAt: new Date(),
    },
  });

  const personalUsages = await tx.personalBonusVoucherUsage.findMany({
    where: {
      orderId: { in: actuallyExpiredIds },
      status: "RESERVED",
    },
    select: { id: true, voucherId: true, discountAmount: true },
  });

  for (const usage of personalUsages) {
    const released = await tx.personalBonusVoucherUsage.updateMany({
      where: { id: usage.id, status: "RESERVED" },
      data: { status: "RELEASED" },
    });
    if (released.count !== 1) continue;

    const voucher = await tx.personalBonusVoucher.findUnique({
      where: { id: usage.voucherId },
      select: { isActive: true, expiresAt: true },
    });
    if (!voucher?.isActive || (voucher.expiresAt && voucher.expiresAt <= new Date())) {
      await tx.personalBonusVoucher.updateMany({
        where: {
          id: usage.voucherId,
          reservedDiscountAmount: { gte: usage.discountAmount },
        },
        data: {
          reservedDiscountAmount: { decrement: usage.discountAmount },
        },
      });
    }
  }
}

// POST: Membuat pesanan baru.
export async function POST(request: NextRequest) {
  try {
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

    const body = await request.json().catch(() => null);

    const ebookId =
      typeof body?.ebookId === "string"
        ? body.ebookId.trim()
        : "";

    const voucherCode =
      typeof body?.voucherCode === "string"
        ? body.voucherCode.trim().toUpperCase()
        : "";
    const paymentMethod = body?.paymentMethod === "MANUAL_QRIS" ? "MANUAL_QRIS" : "MIDTRANS";

    const { settings: bonusSettings } = await getBonusSettings();

    if (!ebookId || ebookId.length > 191) {
      return NextResponse.json(
        {
          success: false,
          message: "ID ebook tidak valid.",
        },
        { status: 400 }
      );
    }

    if (voucherCode.length > 100) {
      return NextResponse.json(
        {
          success: false,
          message: "Kode voucher tidak valid.",
        },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { id: session.userId },
      select: { id: true },
    });

    if (!user) {
      return NextResponse.json(
        {
          success: false,
          message: "Akun pengguna tidak ditemukan.",
        },
        { status: 401 }
      );
    }

    const ebook = await prisma.ebook.findUnique({
      where: { id: ebookId },
      select: {
        id: true,
        title: true,
        price: true,
        discountPrice: true,
        isFree: true,
        productType: true,
        bundleProductIds: true,
        bundleFeatures: true,
      },
    });

    if (!ebook) {
      return NextResponse.json(
        {
          success: false,
          message: "Ebook tidak ditemukan.",
        },
        { status: 404 }
      );
    }

    if (ebook.isFree || ebook.price <= 0) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Ebook ini gratis. Gunakan alur akses ebook gratis.",
        },
        { status: 400 }
      );
    }

    const discountPrice = ebook.discountPrice;

    const basePrice =
      discountPrice !== null &&
      discountPrice >= 0 &&
      discountPrice < ebook.price
        ? discountPrice
        : ebook.price;

    const order = await prisma.$transaction(
      async (tx) => {
        // Lepaskan reservasi pesanan lama yang kedaluwarsa.
        await expirePendingOrders(tx, {
          userId: user.id,
          items: {
            some: { ebookId: ebook.id },
          },
        });

        const existingOrder = await tx.order.findFirst({
          where: {
            userId: user.id,
            status: {
              in: [
                "PAID",
                "PENDING_QRIS",
                "WAITING_ADMIN_VERIFICATION",
              ],
            },
            items: {
              some: { ebookId: ebook.id },
            },
          },
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            status: true,
          },
        });

        if (existingOrder?.status === "PAID") {
          throw new Error("ALREADY_OWNED");
        }

        if (existingOrder) {
          throw new Error("ORDER_ALREADY_EXISTS");
        }

        const orderId = `ord_${randomUUID()}`;

        let voucherId: string | null = null;
        let voucherAgentId: string | null = null;
        let voucherDiscountAmount = 0;
        let agentCommissionRate: number | null = null;
        let agentCommissionBaseAmount: number | null = null;
        let agentCommissionAmount = 0;

        if (voucherCode) {
          // Voucher konsumen yang didanai bonus pribadi dapat dipakai
          // pada kedua mode bisnis. Kode voucher agen tetap mengikuti
          // aturan program agen dan tidak aktif pada Mode 1.
          const personalCandidate = await tx.personalBonusVoucher.findUnique({
            where: { code: voucherCode },
            select: { id: true, userId: true },
          });

          if (personalCandidate) {
            await tx.$queryRaw`
              SELECT "id" FROM "PersonalBonusVoucher"
              WHERE "id" = ${personalCandidate.id}
              FOR UPDATE
            `;

            const now = new Date();
            const personalVoucher = await tx.personalBonusVoucher.findUnique({
              where: { id: personalCandidate.id },
              select: {
                id: true,
                userId: true,
                code: true,
                discountRate: true,
                maxDiscountAmount: true,
                usedDiscountAmount: true,
                reservedDiscountAmount: true,
                isActive: true,
                expiresAt: true,
              },
            });

            if (!personalVoucher || !personalVoucher.isActive) {
              throw new Error("PERSONAL_VOUCHER_INACTIVE");
            }
            if (personalVoucher.expiresAt && personalVoucher.expiresAt <= now) {
              throw new Error("PERSONAL_VOUCHER_EXPIRED");
            }

            const pendingUsage = await tx.personalBonusVoucherUsage.aggregate({
              where: {
                voucherId: personalVoucher.id,
                status: "RESERVED",
              },
              _sum: { discountAmount: true },
            });
            const pendingAmount = pendingUsage._sum.discountAmount ?? 0;
            const availableVoucherDiscount = Math.max(
              0,
              personalVoucher.reservedDiscountAmount - pendingAmount
            );
            const requestedDiscount = Math.floor(
              basePrice * personalVoucher.discountRate / 100
            );
            voucherDiscountAmount = Math.min(
              requestedDiscount,
              availableVoucherDiscount,
              Math.max(0, basePrice - 1)
            );

            if (voucherDiscountAmount <= 0) {
              throw new Error("PERSONAL_VOUCHER_EXHAUSTED");
            }

            const createdOrder = await tx.order.create({
              data: {
                id: orderId,
                userId: user.id,
                totalAmount: Math.max(0, basePrice - voucherDiscountAmount),
                baseAmount: basePrice,
                voucherDiscountAmount,
                personalBonusVoucherId: personalVoucher.id,
                personalBonusVoucherCode: personalVoucher.code,
                referralCommissionBaseAmount: basePrice,
                paymentMethod,
                status: "PENDING_QRIS",
                items: {
                  create: {
                    id: `itm_${randomUUID()}`,
                    ebookId: ebook.id,
                    price: basePrice,
                    bundleSnapshot: ebook.productType === "BUNDLE" ? {
                      productIds: ebook.bundleProductIds,
                      features: ebook.bundleFeatures || [],
                    } : undefined,
                  },
                },
              },
              select: {
                id: true,
                totalAmount: true,
                status: true,
                createdAt: true,
                voucherCode: true,
                personalBonusVoucherCode: true,
                voucherDiscountAmount: true,
                items: {
                  select: {
                    ebookId: true,
                    price: true,
                  },
                },
              },
            });

            await tx.personalBonusVoucherUsage.create({
              data: {
                id: `pbvu_${randomUUID()}`,
                voucherId: personalVoucher.id,
                orderId,
                discountAmount: voucherDiscountAmount,
                status: "RESERVED",
              },
            });

            return createdOrder;
          }

          if (bonusSettings.activeReferralMode === "LEVEL_1") {
            throw new Error("AGENT_PROGRAM_DISABLED");
          }

          const voucherCandidate = await tx.agentVoucher.findUnique({
            where: { code: voucherCode },
            select: {
              id: true,
              agentId: true,
            },
          });

          if (!voucherCandidate) {
            throw new Error("VOUCHER_NOT_FOUND");
          }

          // Kunci kontrak terlebih dahulu agar dua pesanan
          // tidak menggunakan kuota terakhir secara bersamaan.
          const contractCandidate = await tx.agentContract.findFirst({
            where: {
              userId: voucherCandidate.agentId,
              status: "ACTIVE",
              startAt: { lte: new Date() },
              endAt: { gt: new Date() },
            },
            orderBy: { endAt: "desc" },
            select: { id: true },
          });

          if (!contractCandidate) {
            throw new Error("AGENT_CONTRACT_INACTIVE");
          }

          await tx.$queryRaw`
            SELECT "id"
            FROM "AgentContract"
            WHERE "id" = ${contractCandidate.id}
            FOR UPDATE
          `;

          // Kunci voucher untuk mencegah penggunaan bersamaan
          // melampaui batas maksimal voucher.
          await tx.$queryRaw`
            SELECT "id"
            FROM "AgentVoucher"
            WHERE "id" = ${voucherCandidate.id}
            FOR UPDATE
          `;

          const now = new Date();

          const contract = await tx.agentContract.findFirst({
            where: {
              id: contractCandidate.id,
              userId: voucherCandidate.agentId,
              status: "ACTIVE",
              startAt: { lte: now },
              endAt: { gt: now },
            },
            select: {
              id: true,
              packageLevel: true,
              quotaGranted: true,
              quotaCarryIn: true,
            },
          });

          if (!contract) {
            throw new Error("AGENT_CONTRACT_INACTIVE");
          }

          const voucher = await tx.agentVoucher.findUnique({
            where: { id: voucherCandidate.id },
            select: {
              id: true,
              agentId: true,
              discountType: true,
              discountValue: true,
              maxUsage: true,
              usedCount: true,
              startsAt: true,
              expiresAt: true,
              isActive: true,
            },
          });

          if (
            !voucher ||
            !voucher.isActive ||
            voucher.agentId !== voucherCandidate.agentId
          ) {
            throw new Error("VOUCHER_INACTIVE");
          }

          if (
            voucher.startsAt &&
            voucher.startsAt > now
          ) {
            throw new Error("VOUCHER_NOT_STARTED");
          }

          if (
            voucher.expiresAt &&
            voucher.expiresAt <= now
          ) {
            throw new Error("VOUCHER_EXPIRED");
          }

         const agentPackage = await tx.agentPackage.findUnique({
  where: {
    level: contract.packageLevel as
      | "PREMIUM"
      | "ADVANCE"
      | "ULTIMATE",
  },
  select: {
    commissionRate: true,
    isActive: true,
  },
});

if (!agentPackage || !agentPackage.isActive) {
  throw new Error("AGENT_PACKAGE_INVALID");
}

const commissionRate =
  bonusSettings.agentMarginRates[contract.packageLevel] ??
  agentPackage.commissionRate;

if (commissionRate <= 0 || commissionRate > 100) {
  throw new Error("AGENT_COMMISSION_INVALID");
}

          const commissionBase = Math.floor(
            (basePrice * commissionRate) / 100
          );

          if (commissionBase <= 0) {
            throw new Error("AGENT_COMMISSION_INVALID");
          }

          const maximumVoucherDiscount = Math.floor(
            commissionBase / 2
          );

          if (
            voucher.discountValue <= 0 ||
            (voucher.discountType === "PERCENTAGE" &&
              voucher.discountValue > 100)
          ) {
            throw new Error("VOUCHER_VALUE_INVALID");
          }

          const requestedDiscount =
            voucher.discountType === "PERCENTAGE"
              ? Math.floor(
                  (commissionBase * voucher.discountValue) / 100
                )
              : voucher.discountValue;

          voucherDiscountAmount = Math.min(
            requestedDiscount,
            maximumVoucherDiscount
          );

          if (voucherDiscountAmount <= 0) {
            throw new Error("VOUCHER_VALUE_INVALID");
          }

          const usageReservations =
            await tx.agentQuotaReservation.count({
              where: {
                voucherId: voucher.id,
                status: "RESERVED",
              },
            });

          if (
            voucher.maxUsage !== null &&
            voucher.usedCount + usageReservations >= voucher.maxUsage
          ) {
            throw new Error("VOUCHER_LIMIT_REACHED");
          }

          // Hitung kuota kontrak.
          const ledger = await tx.agentQuotaLedger.aggregate({
            where: {
              contractId: contract.id,
              type: {
                in: [
                  "USAGE",
                  "CARRYOVER_OUT",
                  "EXPIRED",
                  "ADJUSTMENT",
                ],
              },
            },
            _sum: { delta: true },
          });

          const quotaAdjustment =
            ledger._sum.delta ?? 0;

          const totalQuota =
            contract.quotaGranted +
            contract.quotaCarryIn +
            quotaAdjustment;

          const reservedQuota =
            await tx.agentQuotaReservation.count({
              where: {
                contractId: contract.id,
                status: "RESERVED",
              },
            });

          if (totalQuota - reservedQuota <= 0) {
            throw new Error("AGENT_QUOTA_EMPTY");
          }

          voucherId = voucher.id;
          voucherAgentId = voucher.agentId;
          agentCommissionRate = commissionRate;
          agentCommissionBaseAmount = commissionBase;
          agentCommissionAmount =
            commissionBase - voucherDiscountAmount;

          const totalAmount =
            basePrice - voucherDiscountAmount;

          const createdOrder = await tx.order.create({
            data: {
              id: orderId,
              userId: user.id,
              totalAmount,
              baseAmount: basePrice,
              voucherDiscountAmount,
              voucherId,
              voucherCode,
              voucherAgentId,
              agentCommissionRate,
              agentCommissionBaseAmount,
              agentCommissionAmount,
              referralCommissionBaseAmount: basePrice,
              paymentMethod,
              status: "PENDING_QRIS",
              items: {
                create: {
                  id: `itm_${randomUUID()}`,
                  ebookId: ebook.id,
                  price: basePrice,
                  bundleSnapshot: ebook.productType === "BUNDLE" ? {
                    productIds: ebook.bundleProductIds,
                    features: ebook.bundleFeatures || [],
                  } : undefined,
                },
              },
            },
            select: {
              id: true,
              totalAmount: true,
              status: true,
              createdAt: true,
              voucherCode: true,
              personalBonusVoucherCode: true,
              voucherDiscountAmount: true,
              items: {
                select: {
                  ebookId: true,
                  price: true,
                },
              },
            },
          });

          // Reservasi kuota dan penggunaan voucher sampai
          // pesanan dibayar, ditolak, atau kedaluwarsa.
          await tx.agentQuotaReservation.create({
            data: {
              id: `aqr_${randomUUID()}`,
              agentId: voucher.agentId,
              contractId: contract.id,
              orderId,
              voucherId: voucher.id,
              discountAmount: voucherDiscountAmount,
              status: "RESERVED",
            },
          });

          return createdOrder;
        }

        // Alur pembelian biasa tanpa voucher tetap berjalan.
        return tx.order.create({
          data: {
            id: orderId,
            userId: user.id,
            totalAmount: basePrice,
            baseAmount: basePrice,
            referralCommissionBaseAmount: basePrice,
            paymentMethod,
            status: "PENDING_QRIS",
            items: {
              create: {
                id: `itm_${randomUUID()}`,
                ebookId: ebook.id,
                price: basePrice,
                bundleSnapshot: ebook.productType === "BUNDLE" ? {
                  productIds: ebook.bundleProductIds,
                  features: ebook.bundleFeatures || [],
                } : undefined,
              },
            },
          },
          select: {
            id: true,
            totalAmount: true,
            status: true,
            createdAt: true,
            voucherCode: true,
            personalBonusVoucherCode: true,
            items: {
              select: {
                ebookId: true,
                price: true,
              },
            },
          },
        });
      },
      {
        maxWait: 10000,
        timeout: 20000,
      }
    );

    // Kaitkan checkout dengan aktivitas iklan/pengunjung terakhir.
    // Kegagalan pencatatan analitik tidak boleh menggagalkan pesanan.
    const visitorCookieName = "ibp_ebook_visitor";
    const visitorKey =
      request.cookies.get(visitorCookieName)?.value || randomUUID();
    try {
      const ebookId = order.items[0]?.ebookId;
      if (ebookId) {
        const attribution = await prisma.ebookAnalyticsEvent.findFirst({
          where: {
            ebookId,
            visitorKey,
            eventType: { in: ["PRODUCT_CLICK", "BUY_CLICK"] },
          },
          orderBy: { createdAt: "desc" },
          select: {
            source: true,
            medium: true,
            campaign: true,
            term: true,
            content: true,
            referrer: true,
          },
        });
        await prisma.ebookAnalyticsEvent.create({
          data: {
            id: randomUUID(),
            ebookId,
            eventType: "CHECKOUT_STARTED",
            visitorKey,
            orderId: order.id,
            source: attribution?.source ?? null,
            medium: attribution?.medium ?? null,
            campaign: attribution?.campaign ?? null,
            term: attribution?.term ?? null,
            content: attribution?.content ?? null,
            referrer: attribution?.referrer ?? null,
          },
        });
      }
    } catch (analyticsError) {
      console.error("Gagal mengaitkan checkout dengan analitik:", analyticsError);
    }

    const response = NextResponse.json(
      {
        success: true,
        message: "Pesanan berhasil dibuat.",
        data: {
          ...order,
          voucherCode: order.personalBonusVoucherCode ?? order.voucherCode,
        },
      },
      { status: 201 }
    );
    if (!request.cookies.get(visitorCookieName)) {
      response.cookies.set(visitorCookieName, visitorKey, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 365,
      });
    }
    return response;
  } catch (error) {
    const code =
      error instanceof Error ? error.message : "";

    const messages: Record<string, string> = {
      ALREADY_OWNED:
        "Produk ini sudah Anda miliki di perpustakaan Anda.",
      ORDER_ALREADY_EXISTS:
        "Anda sudah memiliki pesanan untuk ebook ini. Silakan periksa status pembayaran di dashboard.",
      VOUCHER_NOT_FOUND: "Kode voucher tidak ditemukan.",
      VOUCHER_INACTIVE: "Voucher sedang tidak aktif.",
      VOUCHER_NOT_STARTED: "Voucher belum memasuki masa berlaku.",
      VOUCHER_EXPIRED: "Masa berlaku voucher telah berakhir.",
      VOUCHER_LIMIT_REACHED:
        "Kuota penggunaan voucher sudah habis.",
      VOUCHER_VALUE_INVALID:
        "Nilai diskon voucher tidak valid.",
      AGENT_CONTRACT_INACTIVE:
        "Kontrak agen sudah tidak aktif atau telah berakhir.",
      AGENT_PACKAGE_INVALID:
        "Paket agen tidak valid.",
      AGENT_COMMISSION_INVALID:
        "Komisi agen tidak dapat dihitung.",
      AGENT_QUOTA_EMPTY:
        "Kuota penjualan agen sudah habis.",
      AGENT_PROGRAM_DISABLED:
        "Program voucher agen tidak aktif pada Mode 1. Pastikan kode voucher konsumen benar.",
      PERSONAL_VOUCHER_INACTIVE:
        "Voucher konsumen sudah tidak aktif.",
      PERSONAL_VOUCHER_EXPIRED:
        "Masa berlaku voucher konsumen sudah berakhir.",
      PERSONAL_VOUCHER_EXHAUSTED:
        "Batas diskon voucher konsumen sudah habis.",
    };

    if (messages[code]) {
      const conflict =
        code === "ALREADY_OWNED" ||
        code === "ORDER_ALREADY_EXISTS";
      const forbidden = code === "AGENT_PROGRAM_DISABLED";

      return NextResponse.json(
        {
          success: false,
          code,
          message: messages[code],
        },
        { status: conflict ? 409 : forbidden ? 403 : 400 }
      );
    }

    console.error("Gagal membuat pesanan:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Pesanan gagal dibuat. Silakan coba kembali.",
      },
      { status: 500 }
    );
  }
}

// GET: Mengambil riwayat pesanan pengguna.
export async function GET(request: NextRequest) {
  try {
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

    // Kedaluwarsa dan pelepasan reservasi dilakukan atomik.
    await prisma.$transaction(async (tx) => {
      await expirePendingOrders(tx, {
        userId: session.userId,
      });
    });

    const orders = await prisma.order.findMany({
      where: {
        userId: session.userId,
      },
      orderBy: {
        createdAt: "desc",
      },
      take: 50,
      select: {
        id: true,
        totalAmount: true,
        status: true,
        paymentMethod: true,
        proofImageUrl: true,
        midtransToken: true,
        midtransRedirectUrl: true,
        midtransRequestLockedAt: true,
        createdAt: true,
        updatedAt: true,
        notes: true,
        voucherCode: true,
        personalBonusVoucherCode: true,
        voucherDiscountAmount: true,
        items: {
          select: {
            ebookId: true,
            price: true,
            ebook: {
              select: {
                title: true,
                coverUrl: true,
              },
            },
          },
        },
      },
    });

    const data = orders.map((order) => {
      const deadlineTime =
        new Date(order.createdAt).getTime() + DAY_MS;
      const { midtransToken, midtransRedirectUrl, midtransRequestLockedAt, ...safeOrder } = order;

      return {
        ...safeOrder,
        midtransPaymentStarted: Boolean(midtransToken || midtransRedirectUrl || midtransRequestLockedAt),
        voucherCode: order.personalBonusVoucherCode ?? order.voucherCode,
        deadline: new Date(deadlineTime).toISOString(),
        remainingMs:
          order.status === "PENDING_QRIS"
            ? Math.max(0, deadlineTime - Date.now())
            : 0,
      };
    });

    return NextResponse.json(
      {
        success: true,
        total: data.length,
        data,
      },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error) {
    console.error("Gagal mengambil status pesanan:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Status pesanan gagal dimuat.",
      },
      { status: 500 }
    );
  }
}
