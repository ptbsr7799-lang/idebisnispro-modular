import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { prisma } from "@/modules/database/server/prisma";
import { getBonusSettings } from "@/modules/referral-policy/server/bonus-settings";
import { SESSION_COOKIE, verifySessionToken } from "@/modules/authentication/server/auth";

export const runtime = "nodejs";

const QRIS_IMAGE =
  "https://oueeehmoihvdlijfhpdg.supabase.co/storage/v1/object/public/ptbsr-QR/ptbsr-qris.svg";

function addMonths(date: Date, months: number) {
  const result = new Date(date);
  const day = result.getDate();

  result.setDate(1);
  result.setMonth(result.getMonth() + months);

  const lastDay = new Date(
    result.getFullYear(),
    result.getMonth() + 1,
    0,
  ).getDate();

  result.setDate(Math.min(day, lastDay));

  return result;
}

export async function POST(request: NextRequest) {
  try {
    const token = request.cookies.get(SESSION_COOKIE)?.value;

    if (!token) {
      return NextResponse.json(
        { success: false, message: "Silakan login terlebih dahulu." },
        { status: 401 },
      );
    }

    const session = await verifySessionToken(token);

    if (!session?.userId) {
      return NextResponse.json(
        { success: false, message: "Sesi login tidak valid." },
        { status: 401 },
      );
    }

    const { settings: bonusSettings } = await getBonusSettings();
    if (bonusSettings.activeReferralMode === "LEVEL_1") {
      return NextResponse.json(
        {
          success: false,
          code: "AGENT_PROGRAM_DISABLED",
          message: "Program agen tidak tersedia pada Mode 1.",
        },
        { status: 403 },
      );
    }

    const body = await request.json();
    const packageLevel = String(body.packageLevel ?? "").toUpperCase();

    if (!["PREMIUM", "ADVANCE", "ULTIMATE"].includes(packageLevel)) {
      return NextResponse.json(
        { success: false, message: "Paket agen tidak valid." },
        { status: 400 },
      );
    }

    const result = await prisma.$transaction(
      async (tx) => {
        // Lock user agar dua permintaan pemesanan tidak berjalan bersamaan.
        await tx.$queryRaw`
          SELECT "id"
          FROM "User"
          WHERE "id" = ${session.userId}
          FOR UPDATE
        `;

        const user = await tx.user.findUnique({
          where: { id: session.userId },
          select: {
            id: true,
            name: true,
            email: true,
            memberStatus: true,
          },
        });

        if (!user) {
          return {
            error: "Akun anggota tidak ditemukan.",
            status: 404,
          };
        }

        if (user.memberStatus !== "AKTIF") {
          return {
            error:
              "Anda harus menjadi Active Member terlebih dahulu. Silakan membeli ebook dan menunggu verifikasi admin sebelum mendaftar paket agen.",
            status: 403,
          };
        }

        const agentPackage = await tx.agentPackage.findUnique({
          where: {
            level: packageLevel as
              | "PREMIUM"
              | "ADVANCE"
              | "ULTIMATE",
          },
        });

        if (!agentPackage || !agentPackage.isActive) {
          return {
            error: "Paket agen tidak tersedia atau sedang dinonaktifkan.",
            status: 404,
          };
        }

        // Cegah pemesanan ganda selama masih ada pesanan paket yang menunggu.
        const pendingContract = await tx.agentContract.findFirst({
          where: {
            userId: user.id,
            status: "PENDING",
            paymentOrder: {
              status: {
                in: ["PENDING_QRIS", "WAITING_ADMIN_VERIFICATION"],
              },
            },
          },
          include: {
            paymentOrder: {
              select: {
                id: true,
                totalAmount: true,
                status: true,
                createdAt: true,
              },
            },
          },
        });

        if (pendingContract?.paymentOrder) {
          return {
            error:
              "Anda masih memiliki pesanan paket agen yang menunggu pembayaran atau verifikasi admin.",
            status: 409,
          };
        }

        // Reservasi kuota ebook yang belum selesai harus diselesaikan dahulu.
        const reservedQuota = await tx.agentQuotaReservation.findFirst({
          where: {
            agentId: user.id,
            status: "RESERVED",
          },
          select: { id: true },
        });

        if (reservedQuota) {
          return {
            error:
              "Masih ada penggunaan kuota ebook yang sedang diproses. Selesaikan transaksi tersebut sebelum mengubah paket agen.",
            status: 409,
          };
        }
//-------------//
       const previousContracts = await tx.agentContract.findMany({
  where: {
    userId: user.id,
    status: {
      in: ["ACTIVE", "EXPIRED"],
    },
  },
  orderBy: [
    { endAt: "desc" },
    { createdAt: "desc" },
  ],
  take: 20,
});

const createdAt = new Date();

const activeContracts = previousContracts.filter(
  (contract) =>
    contract.status === "ACTIVE" &&
    contract.endAt > createdAt,
);

if (activeContracts.length > 1) {
  return {
    error:
      "Ditemukan lebih dari satu kontrak agen aktif. Hubungi administrator untuk pemeriksaan.",
    status: 409,
  };
}

const activeContract = activeContracts[0] ?? null;
const previousContract =
  activeContract ?? previousContracts[0] ?? null;

const targetPackageSortOrder = agentPackage.sortOrder;

let provisionalStart = createdAt;

if (previousContract) {
  const previousPackage = await tx.agentPackage.findUnique({
    where: {
      level: previousContract.packageLevel,
    },
    select: {
      sortOrder: true,
    },
  });

  if (!previousPackage) {
    return {
      error:
        "Data paket kontrak sebelumnya tidak ditemukan. Hubungi administrator.",
      status: 409,
    };
  }

  const isHigherLevel =
    targetPackageSortOrder > previousPackage.sortOrder;

  const isSameLevel =
    targetPackageSortOrder === previousPackage.sortOrder;

  const isLowerLevel =
    targetPackageSortOrder < previousPackage.sortOrder;

  const wasActiveWhenOrdered =
    previousContract.status === "ACTIVE" &&
    createdAt < previousContract.endAt;

  const isWithinGraceWhenOrdered =
    createdAt >= previousContract.endAt &&
    createdAt <= previousContract.renewalDeadline;

  if (wasActiveWhenOrdered) {
    if (isLowerLevel) {
      return {
        error:
          "Downgrade tidak diperbolehkan selama kontrak masih aktif. Silakan menunggu masa tenggang 30 hari setelah kontrak berakhir.",
        status: 409,
      };
    }

    if (isSameLevel) {
      // Renewal aktif dimulai setelah kontrak lama berakhir.
      provisionalStart = previousContract.endAt;
    } else if (isHigherLevel) {
      // Upgrade aktif dimulai saat pembayaran diverifikasi.
      provisionalStart = createdAt;
    }
  } else if (isWithinGraceWhenOrdered) {
    // Upgrade, renewal, dan downgrade diperbolehkan
    // selama masa tenggang 30 hari.
    provisionalStart = previousContract.endAt;
  } else {
    if (isLowerLevel) {
      return {
        error:
          "Downgrade hanya diperbolehkan selama masa tenggang 30 hari setelah kontrak berakhir.",
        status: 409,
      };
    }

    // Setelah masa tenggang, paket sama atau lebih tinggi
    // memulai kontrak baru tanpa carry-over.
    provisionalStart = createdAt;
  }
}

const orderId = `ord_${randomUUID()}`;
const contractId = `agtc_${randomUUID()}`;

const totalAmount = agentPackage.price;

const provisionalEnd = addMonths(
  provisionalStart,
  agentPackage.contractMonths,
);
//-------------//
        const order = await tx.order.create({
          data: {
            id: orderId,
            userId: user.id,
            totalAmount,
            baseAmount: totalAmount,
            referralCommissionBaseAmount: totalAmount,
            status: "PENDING_QRIS",
            qrisImageUrl: QRIS_IMAGE,
          },
        });

        await tx.agentContract.create({
          data: {
            id: contractId,
            userId: user.id,
            packageLevel: agentPackage.level,
            contractPrice: agentPackage.price,
            startAt: provisionalStart,
            endAt: provisionalEnd,
            renewalDeadline: new Date(
              provisionalEnd.getTime() + 30 * 24 * 60 * 60 * 1000,
            ),
            quotaGranted: agentPackage.quota,
            quotaCarryIn: 0,
            status: "PENDING",
            paymentOrderId: order.id,
          },
        });

        return {
          order: {
            id: order.id,
            totalAmount: order.totalAmount,
            status: order.status,
            packageLevel: agentPackage.level,
            packageName: agentPackage.name,
            qrisImageUrl: QRIS_IMAGE,
            createdAt: order.createdAt,
          },
        };
      },
      {
        maxWait: 10000,
        timeout: 20000,
      },
    );

    if ("error" in result) {
      return NextResponse.json(
        {
          success: false,
          message: result.error,
        },
        { status: result.status },
      );
    }

    return NextResponse.json({
      success: true,
      message:
        "Pesanan paket agen berhasil dibuat. Silakan lakukan pembayaran melalui QRIS.",
      order: result.order,
    });
  } catch (error) {
    console.error("[AGENT_ORDER_POST]", error);

    return NextResponse.json(
      {
        success: false,
        message: "Terjadi kesalahan saat membuat pesanan paket agen.",
      },
      { status: 500 },
    );
  }
}