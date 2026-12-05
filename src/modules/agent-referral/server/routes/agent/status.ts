
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/modules/database/server/prisma";
import { SESSION_COOKIE, verifySessionToken } from "@/modules/authentication/server/auth";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  try {
    const token = request.cookies.get(SESSION_COOKIE)?.value;
    const session = await verifySessionToken(token);

    if (!session) {
      return NextResponse.json(
        {
          success: false,
          message: "Silakan login terlebih dahulu.",
        },
        { status: 401 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { id: session.userId },
      select: {
        id: true,
        memberStatus: true,
        agentLevel: true,
      },
    });

    if (!user) {
      return NextResponse.json(
        {
          success: false,
          message: "Data anggota tidak ditemukan.",
        },
        { status: 404 }
      );
    }

    const now = new Date();

    const activeContract = await prisma.agentContract.findFirst({
      where: {
        userId: user.id,
        status: "ACTIVE",
        endAt: {
          gt: now,
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    const latestContract =
      activeContract ??
      (await prisma.agentContract.findFirst({
        where: {
          userId: user.id,
        },
        orderBy: {
          createdAt: "desc",
        },
      }));

    const packages = await prisma.agentPackage.findMany({
      where: {
        isActive: true,
      },
      orderBy: {
        sortOrder: "asc",
      },
    });

    if (!latestContract) {
      return NextResponse.json({
        success: true,
        hasContract: false,
        hasActiveContract: false,
        memberStatus: user.memberStatus,
        agentLevel: user.agentLevel,
        currentContract: null,
        nextPackage: packages[0] ?? null,
        quota: {
          quotaGranted: 0,
          quotaCarryIn: 0,
          quotaTotal: 0,
          quotaUsed: 0,
          quotaReserved: 0,
          quotaRemaining: 0,
          quotaAdjustment: 0,
        },
        packages,
      });
    }

    const currentPackage = await prisma.agentPackage.findUnique({
      where: {
        level: latestContract.packageLevel,
      },
    });

    const [ledger, reservedCount] = await Promise.all([
      prisma.agentQuotaLedger.aggregate({
        where: {
          contractId: latestContract.id,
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
      }),

      prisma.agentQuotaReservation.count({
        where: {
          contractId: latestContract.id,
          status: "RESERVED",
        },
      }),
    ]);

    const quotaAdjustment = ledger._sum.delta ?? 0;

    const quotaGranted = latestContract.quotaGranted;
    const quotaCarryIn = latestContract.quotaCarryIn;

    const quotaTotal =
      quotaGranted +
      quotaCarryIn +
      quotaAdjustment;

    const quotaUsedResult =
      await prisma.agentQuotaLedger.aggregate({
        where: {
          contractId: latestContract.id,
          type: "USAGE",
          delta: {
            lt: 0,
          },
        },
        _sum: {
          delta: true,
        },
      });

    const quotaUsed = Math.abs(
      quotaUsedResult._sum.delta ?? 0
    );

    const quotaRemaining = Math.max(
      0,
      quotaTotal - reservedCount
    );

    const nextPackage = currentPackage
      ? packages.find(
          (item) =>
            item.sortOrder > currentPackage.sortOrder
        ) ?? null
      : packages[0] ?? null;

    const contractIsActive =
      latestContract.status === "ACTIVE" &&
      latestContract.endAt > now;

    return NextResponse.json({
      success: true,
      hasContract: true,
      hasActiveContract: contractIsActive,
      memberStatus: user.memberStatus,
      agentLevel: user.agentLevel,

      currentContract: {
        id: latestContract.id,
        packageLevel: latestContract.packageLevel,
        packageName: currentPackage?.name ?? latestContract.packageLevel,
        contractPrice: latestContract.contractPrice,
        status: latestContract.status,
        startAt: latestContract.startAt,
        endAt: latestContract.endAt,
        renewalDeadline: latestContract.renewalDeadline,
        quotaGranted,
        quotaCarryIn,
      },

      quota: {
        quotaGranted,
        quotaCarryIn,
        quotaTotal,
        quotaUsed,
        quotaReserved: reservedCount,
        quotaRemaining,
        quotaAdjustment,
      },

      nextPackage,
      packages,
    });
  } catch (error) {
    console.error("Agent status error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Gagal mengambil status kemitraan.",
      },
      { status: 500 }
    );
  }
}
