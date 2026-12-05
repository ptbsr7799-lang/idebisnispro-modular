
import { NextRequest, NextResponse } from "next/server";
import { randomUUID, timingSafeEqual } from "node:crypto";
import { prisma } from "@/modules/database/server/prisma";
import { getBonusSettings } from "@/modules/referral-policy/server/bonus-settings";
import {
  SESSION_COOKIE,
  verifySessionToken,
} from "@/modules/authentication/server/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function addMonths(date: Date, months: number) {
  const result = new Date(date);
  const day = result.getDate();

  result.setDate(1);
  result.setMonth(result.getMonth() + months);

  const lastDay = new Date(
    result.getFullYear(),
    result.getMonth() + 1,
    0
  ).getDate();

  result.setDate(Math.min(day, lastDay));

  return result;
}

function addDays(date: Date, days: number) {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

export async function POST(request: NextRequest) {
  try {
    // Endpoint ini tetap khusus admin. Jalur internal hanya menerima
    // Server Key Midtrans yang tidak pernah dikirim ke browser.
    const providedInternalKey = request.headers.get("x-idebisnispro-payment-key") ?? "";
    const expectedInternalKey = process.env.MIDTRANS_SERVER_KEY ?? "";
    const isInternalPaymentRequest =
      expectedInternalKey.length > 0 &&
      providedInternalKey.length === expectedInternalKey.length &&
      timingSafeEqual(Buffer.from(providedInternalKey), Buffer.from(expectedInternalKey));

    let admin: { id: string; role: string } | null = null;

    if (isInternalPaymentRequest) {
      admin = await prisma.user.findFirst({
        where: { role: "ADMIN" },
        select: { id: true, role: true },
      });
    } else {
      const token = request.cookies.get(SESSION_COOKIE)?.value;
      const session = verifySessionToken(token);

      if (!session) {
        return NextResponse.json(
          { success: false, message: "Silakan login terlebih dahulu." },
          { status: 401 }
        );
      }

      admin = await prisma.user.findUnique({
        where: { id: session.userId },
        select: { id: true, role: true },
      });
    }

    if (!admin || admin.role !== "ADMIN") {
      return NextResponse.json(
        { success: false, message: "Akses khusus admin." },
        { status: 403 }
      );
    }

    const { settings: bonusSettings } = await getBonusSettings();

    const body = await request.json().catch(() => null);

    const orderId =
      typeof body?.orderId === "string"
        ? body.orderId.trim()
        : "";

    if (!orderId) {
      return NextResponse.json(
        {
          success: false,
          message: "ID order wajib diisi.",
        },
        { status: 400 }
      );
    }

    const result = await prisma.$transaction(
      async (tx) => {
        const order = await tx.order.findUnique({
          where: { id: orderId },
          include: {
            user: {
              select: {
                id: true,
                referredById: true,
              },
            },
            quotaReservation: true,
            agentContract: true,
            items: {
              include: {
                ebook: {
                  select: {
                    category: true,
                    categoryInfo: { select: { slug: true, parent: { select: { slug: true } } } },
                  },
                },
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
        if (order.paymentMethod === "MIDTRANS" && !isInternalPaymentRequest) return { kind: "INVALID_STATUS" as const, status: "MIDTRANS_ONLY" };

        if (
          order.status !== "PENDING_QRIS" &&
          order.status !== "WAITING_ADMIN_VERIFICATION"
        ) {
          return {
            kind: "INVALID_STATUS" as const,
            status: order.status,
          };
        }

        const isAgentPackageOrder =
          order.agentContract !== null;

        // Pesanan voucher ebook wajib mempunyai reservasi aktif.
        if (
          order.voucherId &&
          (!order.quotaReservation ||
            order.quotaReservation.status !== "RESERVED")
        ) {
          return { kind: "RESERVATION_INVALID" as const };
        }

        // Cegah pembayaran setelah batas waktu 24 jam.
        if (
          order.status === "PENDING_QRIS" &&
          order.createdAt.getTime() <
            Date.now() - 24 * 60 * 60 * 1000
        ) {
          const expiredUpdate = await tx.order.updateMany({
            where: {
              id: order.id,
              status: "PENDING_QRIS",
            },
            data: {
              status: "EXPIRED",
              notes:
                "Pesanan kedaluwarsa setelah 24 jam tanpa pembayaran.",
            },
          });
          if (expiredUpdate.count !== 1) {
            return { kind: "CONFLICT" as const };
          }

          await tx.agentQuotaReservation.updateMany({
            where: {
              orderId: order.id,
              status: "RESERVED",
            },
            data: {
              status: "RELEASED",
              resolvedAt: new Date(),
            },
          });

          await tx.agentContract.updateMany({
            where: {
              paymentOrderId: order.id,
              status: "PENDING",
            },
            data: {
              status: "CANCELLED",
            },
          });

          const expiredVoucherUsage = await tx.personalBonusVoucherUsage.findUnique({
            where: { orderId: order.id },
            select: { id: true, voucherId: true, discountAmount: true, status: true },
          });
          if (expiredVoucherUsage?.status === "RESERVED") {
            const released = await tx.personalBonusVoucherUsage.updateMany({
              where: { id: expiredVoucherUsage.id, status: "RESERVED" },
              data: { status: "RELEASED" },
            });
            if (released.count === 1) {
              await tx.personalBonusVoucher.updateMany({
                where: {
                  id: expiredVoucherUsage.voucherId,
                  reservedDiscountAmount: { gte: expiredVoucherUsage.discountAmount },
                },
                data: {
                  reservedDiscountAmount: { decrement: expiredVoucherUsage.discountAmount },
                },
              });
            }
          }

          return { kind: "ORDER_EXPIRED" as const };
        }

        if (order.personalBonusVoucherId) {
          const personalVoucherReservation =
            await tx.personalBonusVoucherUsage.findUnique({
              where: { orderId: order.id },
              select: { status: true, discountAmount: true, voucherId: true },
            });
          if (
            !personalVoucherReservation ||
            personalVoucherReservation.status !== "RESERVED" ||
            personalVoucherReservation.voucherId !== order.personalBonusVoucherId ||
            personalVoucherReservation.discountAmount !== order.voucherDiscountAmount
          ) {
            return { kind: "PERSONAL_VOUCHER_RESERVATION_INVALID" as const };
          }
        }

        const verifiedAt = new Date();

        // ==========================================
        // VALIDASI DAN AKTIVASI KONTRAK PAKET AGEN
        // ==========================================

        let agentPackageResult:
          | {
              packageLevel: string;
              packageName: string;
              contractStartAt: Date;
              contractEndAt: Date;
              quotaGranted: number;
              quotaCarryIn: number;
              carryoverExpired: number;
              contractType: string;
            }
          | null = null;

        if (isAgentPackageOrder) {
          const pendingContract = order.agentContract!;

          if (
            pendingContract.status !== "PENDING" ||
            pendingContract.paymentOrderId !== order.id
          ) {
            return {
              kind: "AGENT_CONTRACT_INVALID" as const,
            };
          }

          // Pastikan anggota masih AKTIF.
          const buyer = await tx.user.findUnique({
            where: { id: order.userId },
            select: {
              id: true,
              memberStatus: true,
            },
          });

          if (!buyer || buyer.memberStatus !== "AKTIF") {
            return {
              kind: "AGENT_MEMBER_NOT_ACTIVE" as const,
            };
          }

          // Kunci baris user untuk mencegah dua proses
          // pembelian atau aktivasi kontrak bersamaan.
          await tx.$queryRaw`
            SELECT "id"
            FROM "User"
            WHERE "id" = ${order.userId}
            FOR UPDATE
          `;

          // Reservasi ebook yang masih berjalan harus
          // diselesaikan sebelum kontrak agen diaktifkan.
          const reservedTransactions =
            await tx.agentQuotaReservation.count({
              where: {
                agentId: order.userId,
                status: "RESERVED",
              },
            });

          if (reservedTransactions > 0) {
            return {
              kind: "AGENT_RESERVATION_PENDING" as const,
              count: reservedTransactions,
            };
          }

          const selectedPackage =
            await tx.agentPackage.findUnique({
              where: {
                level: pendingContract.packageLevel,
              },
            });

          if (
            !selectedPackage ||
            !selectedPackage.isActive ||
            selectedPackage.level === "FREE"
          ) {
            return {
              kind: "AGENT_PACKAGE_INVALID" as const,
            };
          }

          // Ambil riwayat kontrak sebelumnya.
          // Kontrak PENDING yang sedang diverifikasi dikecualikan.
          const previousContracts =
            await tx.agentContract.findMany({
              where: {
                userId: order.userId,
                id: {
                  not: pendingContract.id,
                },
                status: {
                  in: ["ACTIVE", "EXPIRED"],
                },
              },
              orderBy: [
                { endAt: "desc" },
                { createdAt: "desc" },
              ],
            });

          const activeContracts = previousContracts.filter(
            (contract) =>
              contract.status === "ACTIVE" &&
              contract.endAt.getTime() > verifiedAt.getTime()
          );

          if (activeContracts.length > 1) {
            return {
              kind: "MULTIPLE_ACTIVE_CONTRACTS" as const,
            };
          }

          const previousContract =
            activeContracts[0] ?? previousContracts[0] ?? null;

          const packageLevels = await tx.agentPackage.findMany({
            where: {
              level: {
                in: [
                  "PREMIUM",
                  "ADVANCE",
                  "ULTIMATE",
                  ...(previousContract
                    ? [previousContract.packageLevel]
                    : []),
                ],
              },
            },
            select: {
              level: true,
              sortOrder: true,
            },
          });

          const packageOrder = new Map(
            packageLevels.map((item) => [
              item.level,
              item.sortOrder,
            ])
          );

          const selectedSortOrder =
            packageOrder.get(selectedPackage.level);

          if (selectedSortOrder === undefined) {
            return {
              kind: "AGENT_PACKAGE_INVALID" as const,
            };
          }
//-----//
         // ==========================================
// KLASIFIKASI TRANSAKSI DAN CARRY-OVER KUOTA
// ==========================================

let contractType:
  | "NEW"
  | "UPGRADE"
  | "RENEWAL"
  | "DOWNGRADE"
  | "UPGRADE_AFTER_GRACE"
  | "RENEWAL_AFTER_GRACE" = "NEW";
let contractStartAt = verifiedAt;
let quotaCarryIn = 0;
let carryoverExpired = 0;

if (previousContract) {
  const previousSortOrder =
    packageOrder.get(previousContract.packageLevel);

  if (previousSortOrder === undefined) {
    return {
      kind: "AGENT_PACKAGE_INVALID" as const,
    };
  }

  // Jenis transaksi ditentukan dari perbandingan level paket.
  const isUpgrade =
    selectedSortOrder > previousSortOrder;

  const isRenewal =
    selectedSortOrder === previousSortOrder;

  const isDowngrade =
    selectedSortOrder < previousSortOrder;

  // Periksa kondisi kontrak ketika pesanan dibuat,
  // bukan ketika admin memverifikasi pembayaran.
  const wasActiveWhenOrdered =
    previousContract.status === "ACTIVE" &&
    order.createdAt.getTime() <
      previousContract.endAt.getTime();

  const wasWithinGraceWhenOrdered =
    order.createdAt.getTime() >=
      previousContract.endAt.getTime() &&
    order.createdAt.getTime() <=
      previousContract.renewalDeadline.getTime();

  // Downgrade hanya boleh dilakukan dalam masa tenggang.
  if (isDowngrade && !wasWithinGraceWhenOrdered) {
    return {
      kind: "AGENT_DOWNGRADE_NOT_ALLOWED" as const,
    };
  }

  // Tentukan jenis transaksi dan tanggal mulai kontrak.
  if (wasActiveWhenOrdered) {
    if (isUpgrade) {
      contractType = "UPGRADE";

      // Upgrade aktif langsung dimulai saat pembayaran diverifikasi.
      contractStartAt = verifiedAt;
    } else if (isRenewal) {
      contractType = "RENEWAL";

      // Renewal aktif dimulai setelah kontrak lama berakhir.
      contractStartAt = previousContract.endAt;
    }
  } else if (wasWithinGraceWhenOrdered) {
    if (isUpgrade) {
      contractType = "UPGRADE";
    } else if (isRenewal) {
      contractType = "RENEWAL";
    } else {
      contractType = "DOWNGRADE";
    }

    // Semua transaksi dalam masa tenggang dimulai
    // setelah tanggal berakhirnya kontrak sebelumnya.
    contractStartAt = previousContract.endAt;
  } else {
    // Pembelian setelah masa tenggang.
    if (isUpgrade) {
      contractType = "UPGRADE_AFTER_GRACE";
    } else {
      contractType = "RENEWAL_AFTER_GRACE";
    }

    // Kontrak baru dimulai saat pembayaran diverifikasi.
    contractStartAt = verifiedAt;
  }

  // ==========================================
  // HITUNG SISA KUOTA KONTRAK LAMA
  // ==========================================

  const ledger = await tx.agentQuotaLedger.aggregate({
    where: {
      contractId: previousContract.id,
      type: {
        in: [
          "USAGE",
          "CARRYOVER_OUT",
          "EXPIRED",
          "ADJUSTMENT",
        ],
      },
    },
    _sum: {
      delta: true,
    },
  });

  const quotaAdjustment = ledger._sum.delta ?? 0;

  const availableQuota = Math.max(
    0,
    previousContract.quotaGranted +
      previousContract.quotaCarryIn +
      quotaAdjustment,
  );

  // Carry-over berlaku untuk pesanan yang dibuat ketika
  // kontrak masih aktif atau dalam masa tenggang.
  const canCarryOver =
    wasActiveWhenOrdered ||
    wasWithinGraceWhenOrdered;

  if (canCarryOver) {
    quotaCarryIn = availableQuota;
  } else {
    carryoverExpired = availableQuota;
  }

  // ==========================================
  // TUTUP KONTRAK LAMA
  // ==========================================

  const stillActiveAtVerification =
    previousContract.status === "ACTIVE" &&
    previousContract.endAt.getTime() >
      verifiedAt.getTime();

  await tx.agentContract.update({
    where: {
      id: previousContract.id,
    },
    data: {
      status: "EXPIRED",

      // Kontrak lama hanya dipotong ketika benar-benar
      // dilakukan upgrade saat kontrak masih berjalan.
      ...(stillActiveAtVerification &&
      contractType === "UPGRADE"
        ? { endAt: verifiedAt }
        : {}),
    },
  });

  // ==========================================
  // CATAT PERPINDAHAN ATAU PENGHAPUSAN KUOTA
  // ==========================================

  if (canCarryOver && availableQuota > 0) {
    await tx.agentQuotaLedger.create({
      data: {
        id: `aql_${randomUUID()}`,
        agentId: order.userId,
        contractId: previousContract.id,
        type: "CARRYOVER_OUT",
        delta: -availableQuota,
        notes:
          `Pemindahan sisa kuota ke kontrak baru ${order.id}.`,
      },
    });
  } else if (availableQuota > 0) {
    await tx.agentQuotaLedger.create({
      data: {
        id: `aql_${randomUUID()}`,
        agentId: order.userId,
        contractId: previousContract.id,
        type: "EXPIRED",
        delta: -availableQuota,
        notes:
          "Sisa kuota hangus karena pembaruan dilakukan setelah masa tenggang 30 hari.",
      },
    });
  }
}
		 
//-----//
          const contractEndAt = addMonths(
            contractStartAt,
            selectedPackage.contractMonths
          );

          const renewalDeadline = addDays(
            contractEndAt,
            30
          );

          // Aktifkan kontrak yang terhubung ke order.
await tx.agentContract.update({
  where: {
    id: pendingContract.id,
  },
  data: {
    packageLevel: selectedPackage.level,
    contractType,
    contractPrice: selectedPackage.price,
    startAt: contractStartAt,
    endAt: contractEndAt,
    renewalDeadline,
    quotaGranted: selectedPackage.quota,
    quotaCarryIn,
    status: "ACTIVE",
    activatedAt: verifiedAt,
  },
});

          // Catat kuota dasar paket.
          await tx.agentQuotaLedger.create({
            data: {
              id: `aql_${randomUUID()}`,
              agentId: order.userId,
              contractId: pendingContract.id,
              orderId: order.id,
              type: "GRANT",
              delta: selectedPackage.quota,
              notes:
                `Pemberian kuota paket ${selectedPackage.name}.`,
            },
          });

          // Catat kuota yang dibawa dari kontrak lama.
          if (quotaCarryIn > 0) {
            await tx.agentQuotaLedger.create({
              data: {
                id: `aql_${randomUUID()}`,
                agentId: order.userId,
                contractId: pendingContract.id,
                type: "CARRYOVER_IN",
                delta: quotaCarryIn,
                notes:
                  `Kuota carryover dari kontrak sebelumnya.`,
              },
            });
          }

          // Perbarui level agen dan masa kontrak user.
          await tx.user.update({
            where: {
              id: order.userId,
            },
            data: {
              memberStatus: "AKTIF",
              agentLevel: selectedPackage.level,
              contractEnd: contractEndAt,
            },
          });

          agentPackageResult = {
            packageLevel: selectedPackage.level,
            packageName: selectedPackage.name,
            contractStartAt,
            contractEndAt,
            quotaGranted: selectedPackage.quota,
            quotaCarryIn,
            carryoverExpired,
            contractType,
          };
        }

        // ==========================================
        // UPDATE STATUS ORDER
        // ==========================================

        const updated = await tx.order.updateMany({
          where: {
            id: order.id,
            status: order.status,
          },
          data: {
            status: "PAID",
            verifiedByAdminId: isInternalPaymentRequest ? null : admin.id,
            verifiedAt,
            updatedAt: verifiedAt,
            bonusSettingsSnapshot: JSON.parse(JSON.stringify({
              ...bonusSettings,
              appliedOrderValues: {
                agentCommissionRate: order.agentCommissionRate,
                agentCommissionBaseAmount: order.agentCommissionBaseAmount,
                agentCommissionAmount: order.agentCommissionAmount,
              },
            })),
            notes: isInternalPaymentRequest
              ? (isAgentPackageOrder ? "Pembayaran paket agen terverifikasi otomatis melalui Midtrans." : "Pembayaran terverifikasi otomatis melalui Midtrans.")
              : (isAgentPackageOrder ? "Pembayaran paket agen diverifikasi oleh admin." : "Pembayaran diverifikasi oleh admin."),
          },
        });

        if (updated.count !== 1) {
          return { kind: "CONFLICT" as const };
        }

        // Setiap pembelian ebook/bundle berbayar mengaktifkan keanggotaan.
        // Status AKTIF yang sudah ada tidak pernah diturunkan.
        if (!isAgentPackageOrder) {
          await tx.user.updateMany({
            where: { id: order.userId, memberStatus: "FREE" },
            data: { memberStatus: "AKTIF" },
          });
        }

        // Berikan hak akses fitur paket setelah pembayaran benar-benar PAID.
        const featureEntitlements = order.items.flatMap((item) => {
          const snapshot = item.bundleSnapshot as { features?: Array<{ key?: string; name?: string }> } | null;
          if (!snapshot || !Array.isArray(snapshot.features)) return [];
          return snapshot.features
            .filter((feature) => typeof feature.key === "string" && typeof feature.name === "string")
            .map((feature) => ({
              id: randomUUID(),
              userId: order.userId,
              featureKey: feature.key as string,
              featureName: feature.name as string,
              sourceOrderId: order.id,
            }));
        });
        if (featureEntitlements.length > 0) {
          await tx.userFeatureEntitlement.createMany({
            data: featureEntitlements,
            skipDuplicates: true,
          });
        }

        const personalVoucherUsage = await tx.personalBonusVoucherUsage.findUnique({
          where: { orderId: order.id },
          select: { id: true, voucherId: true, discountAmount: true, status: true },
        });
        if (personalVoucherUsage?.status === "RESERVED") {
          const voucherUpdated = await tx.personalBonusVoucher.updateMany({
            where: {
              id: personalVoucherUsage.voucherId,
              reservedDiscountAmount: { gte: personalVoucherUsage.discountAmount },
            },
            data: {
              reservedDiscountAmount: { decrement: personalVoucherUsage.discountAmount },
              usedDiscountAmount: { increment: personalVoucherUsage.discountAmount },
            },
          });
          if (voucherUpdated.count !== 1) {
            throw new Error("PERSONAL_VOUCHER_RESERVATION_INVALID");
          }
          await tx.personalBonusVoucherUsage.update({
            where: { id: personalVoucherUsage.id },
            data: { status: "REDEEMED" },
          });
        }

        // ==========================================
        // Bonus pribadi Mode 1 hanya dari penjualan retail kepada
        // pelanggan yang terdaftar melalui referral langsung penjual.
        if (
          !isAgentPackageOrder &&
          bonusSettings.activeReferralMode === "LEVEL_1" &&
          order.user.referredById
        ) {
          const directSellerId = order.user.referredById;
          const wibDate = new Date(verifiedAt.getTime() + 7 * 60 * 60 * 1000);
          const year = wibDate.getUTCFullYear();
          const month = wibDate.getUTCMonth() + 1;
          const monthStart = new Date(Date.UTC(year, month - 1, 1) - 7 * 60 * 60 * 1000);
          const nextMonthStart = new Date(Date.UTC(year, month, 1) - 7 * 60 * 60 * 1000);

          const directSales = await tx.order.aggregate({
            where: {
              status: "PAID",
              verifiedAt: { gte: monthStart, lt: nextMonthStart },
              bonusSettingsSnapshot: {
                path: ["activeReferralMode"],
                equals: "LEVEL_1",
              },
              items: { some: {} },
              user: { is: { referredById: directSellerId } },
            },
            _sum: { totalAmount: true },
          });
          const personalTurnover = directSales._sum.totalAmount ?? 0;
          const eligibleThresholds = bonusSettings.monthlyPersonalBonus.thresholds
            .filter((item) => personalTurnover >= item.minimumTurnover)
            .sort((a, b) => b.minimumTurnover - a.minimumTurnover);
          const bonusRate = eligibleThresholds[0]?.rate ?? 0;
          const bonusAmount = Math.floor(personalTurnover * bonusRate / 100);

          await tx.monthlyPersonalBonus.upsert({
            where: {
              userId_year_month: {
                userId: directSellerId,
                year,
                month,
              },
            },
            create: {
              id: `mpb_${randomUUID()}`,
              userId: directSellerId,
              year,
              month,
              turnover: personalTurnover,
              rate: bonusRate,
              amount: bonusAmount,
            },
            update: {
              turnover: personalTurnover,
              rate: bonusRate,
              amount: bonusAmount,
            },
          });
        }

        // LOGIKA VOUCHER EBOOK (TETAP DIPERTAHANKAN)
        // ==========================================

        if (order.voucherId && order.quotaReservation) {
          const reservation = order.quotaReservation;

          const consumed =
            await tx.agentQuotaReservation.updateMany({
              where: {
                id: reservation.id,
                status: "RESERVED",
              },
              data: {
                status: "CONSUMED",
                resolvedAt: verifiedAt,
              },
            });

          if (consumed.count !== 1) {
            throw new Error(
              "Reservasi kuota sudah diproses atau tidak tersedia."
            );
          }

          await tx.agentQuotaLedger.create({
            data: {
              id: `aql_${randomUUID()}`,
              agentId: reservation.agentId,
              contractId: reservation.contractId,
              orderId: order.id,
              type: "USAGE",
              delta: -1,
              notes: `Pemakaian kuota untuk order ${order.id}`,
            },
          });

          if (reservation.voucherId) {
            await tx.agentVoucherUsage.create({
              data: {
                id: `avu_${randomUUID()}`,
                voucherId: reservation.voucherId,
                agentId: reservation.agentId,
                orderId: order.id,
                discountAmount: reservation.discountAmount,
              },
            });

            await tx.agentVoucher.update({
              where: {
                id: reservation.voucherId,
              },
              data: {
                usedCount: {
                  increment: 1,
                },
              },
            });
          }
        }

        // ==========================================
        // KOMISI
        // ==========================================

        const commissions: {
          id: string;
          agentId: string;
          orderId: string;
          amount: number;
          type: string;
        }[] = [];

        // Komisi penjualan agen dari snapshot order ebook.
        if (
          order.voucherAgentId &&
          order.agentCommissionAmount > 0
        ) {
          commissions.push({
            id: `com_${randomUUID()}`,
            agentId: order.voucherAgentId,
            orderId: order.id,
            amount: order.agentCommissionAmount,
            type: "AGENT_SALE",
          });
        }

        const referralBaseAmount =
          order.referralCommissionBaseAmount ??
          order.baseAmount ??
          order.totalAmount;

        // Mode retail dan mode referral agen diatur secara terpisah.
        // Mode 1 menggunakan posisi bonus berdasarkan seluruh riwayat PAID pemilik referral.
        // Mode 4 tetap memakai tarif level yang telah diatur Admin.

        let currentReferrerId = order.user.referredById;
        const visitedReferrerIds = new Set<string>();
        const maxReferralLevels = isAgentPackageOrder
          ? (bonusSettings.agentReferralMode === "LEVEL_4" ? 4 : 1)
          : (bonusSettings.activeReferralMode === "LEVEL_4" ? 4 : 1);

        for (
          let level = 1;
          level <= maxReferralLevels && currentReferrerId;
          level++
        ) {
          if (visitedReferrerIds.has(currentReferrerId)) break;
          visitedReferrerIds.add(currentReferrerId);

          const referrer = await tx.user.findUnique({
            where: { id: currentReferrerId },
            select: {
              id: true,
              memberStatus: true,
              referredById: true,
            },
          });

          if (!referrer) break;

          const eligible = isAgentPackageOrder
            ? referrer.memberStatus === "AKTIF"
            : level === 1 || referrer.memberStatus === "AKTIF";

          let rate = 0;
          let commissionBase = referralBaseAmount;

          if (isAgentPackageOrder) {
            commissionBase =
              order.agentContract?.contractPrice ?? order.totalAmount;
            const packageRates =
              bonusSettings.agentReferral.packageRates[
                order.agentContract?.packageLevel ?? ""
              ];
            rate =
              bonusSettings.agentReferralMode === "LEVEL_1"
                ? packageRates?.level1Rate ?? 0
                : packageRates?.levelRates[level - 1] ?? 0;
          } else if (bonusSettings.activeReferralMode === "LEVEL_4") {
            rate = level === 1 && referrer.memberStatus === "FREE"
              ? bonusSettings.retail.freeRate
              : bonusSettings.retail.levelRates[level - 1] ?? 0;
          } else if (level === 1) {
            const { getRetailReferralPosition } = await import("@/lib/retail-referral-entitlement");
            const position = await getRetailReferralPosition(
              tx,
              referrer.id,
              referrer.memberStatus,
              bonusSettings
            );
            rate = position.rate;
          }

          if (eligible && rate > 0 && commissionBase > 0) {
            const amount = Math.floor((commissionBase * rate) / 100);
            if (amount > 0) {
              commissions.push({
                id: `com_${randomUUID()}`,
                agentId: referrer.id,
                orderId: order.id,
                amount,
                type: `LEVEL_${level}`,
              });
            }
          }

          currentReferrerId = referrer.referredById;
        }

        const created = commissions.length
          ? await tx.commission.createMany({
              data: commissions,
              skipDuplicates: true,
            })
          : { count: 0 };

        return {
          kind: "SUCCESS" as const,
          orderId: order.id,
          totalAmount: order.totalAmount,
          voucherDiscountAmount:
            order.voucherDiscountAmount,
          agentCommissionAmount:
            order.agentCommissionAmount,
          referralCommissionBaseAmount:
            referralBaseAmount,
          commissionsCreated: created.count,
          agentPackage: agentPackageResult,
        };
      },
      {
        maxWait: 10000,
        timeout: 20000,
      }
    );

    // ==========================================
    // HASIL TRANSAKSI
    // ==========================================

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
          message:
            "Order sudah PAID. Tidak diproses ulang untuk mencegah komisi ganda.",
        },
        { status: 409 }
      );
    }

    if (result.kind === "INVALID_STATUS") {
      return NextResponse.json(
        {
          success: false,
          message: result.status === "MIDTRANS_ONLY" ? "Pesanan menggunakan Midtrans dan hanya dapat diverifikasi melalui notifikasi pembayaran otomatis." : `Order tidak bisa diverifikasi dari status ${result.status}.`,
        },
        { status: 409 }
      );
    }

    if (result.kind === "RESERVATION_INVALID") {
      return NextResponse.json(
        {
          success: false,
          message:
            "Reservasi kuota voucher tidak tersedia. Order tidak dapat diverifikasi.",
        },
        { status: 409 }
      );
    }
    if (result.kind === "PERSONAL_VOUCHER_RESERVATION_INVALID") {
      return NextResponse.json(
        {
          success: false,
          message:
            "Reservasi diskon voucher konsumen tidak valid. Order tidak dapat diverifikasi.",
        },
        { status: 409 }
      );
    }


    if (result.kind === "ORDER_EXPIRED") {
      return NextResponse.json(
        {
          success: false,
          message:
            "Pesanan telah kedaluwarsa dan reservasi kuota sudah dilepaskan.",
        },
        { status: 409 }
      );
    }

    if (result.kind === "AGENT_CONTRACT_INVALID") {
      return NextResponse.json(
        {
          success: false,
          message:
            "Kontrak paket agen tidak valid atau sudah diproses.",
        },
        { status: 409 }
      );
    }

    if (result.kind === "AGENT_MEMBER_NOT_ACTIVE") {
      return NextResponse.json(
        {
          success: false,
          message:
            "Pembeli paket agen harus berstatus Active Member. Pembelian ebook harus diverifikasi admin terlebih dahulu.",
        },
        { status: 403 }
      );
    }

    if (result.kind === "AGENT_RESERVATION_PENDING") {
      return NextResponse.json(
        {
          success: false,
          message:
            `Verifikasi paket ditunda. Masih ada ${result.count} transaksi ebook dengan reservasi kuota. Selesaikan atau lepaskan reservasi terlebih dahulu.`,
        },
        { status: 409 }
      );
    }

    if (result.kind === "AGENT_PACKAGE_INVALID") {
      return NextResponse.json(
        {
          success: false,
          message:
            "Data paket agen tidak ditemukan atau paket sudah tidak aktif.",
        },
        { status: 409 }
      );
    }

    if (result.kind === "AGENT_DOWNGRADE_NOT_ALLOWED") {
      return NextResponse.json(
        {
          success: false,
          message:
            "Downgrade paket agen tidak diperbolehkan.",
        },
        { status: 409 }
      );
    }

    

    if (result.kind === "MULTIPLE_ACTIVE_CONTRACTS") {
      return NextResponse.json(
        {
          success: false,
          message:
            "Ditemukan lebih dari satu kontrak aktif. Periksa data kontrak anggota sebelum verifikasi.",
        },
        { status: 409 }
      );
    }

    if (result.kind === "CONFLICT") {
      return NextResponse.json(
        {
          success: false,
          message:
            "Order sedang atau sudah diproses admin lain. Muat ulang halaman.",
        },
        { status: 409 }
      );
    }

    return NextResponse.json({
      success: true,
      message: result.agentPackage
        ? "Pembayaran paket agen berhasil diverifikasi. Kontrak, kuota, level agen, dan komisi referral telah diproses."
        : "Pembayaran ebook berhasil diverifikasi. Kuota agen, penggunaan voucher, dan komisi telah diproses.",
      data: result,
    });
  } catch (error) {
    console.error("Verifikasi pembayaran gagal:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Verifikasi gagal. Periksa log server.",
      },
      { status: 500 }
    );
  }
}
