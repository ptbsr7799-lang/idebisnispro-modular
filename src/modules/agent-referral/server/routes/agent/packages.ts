
import { NextResponse } from "next/server";
import { prisma } from "@/modules/database/server/prisma";
import { getBonusSettings } from "@/modules/referral-policy/server/bonus-settings";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { settings } = await getBonusSettings();
    if (settings.activeReferralMode === "LEVEL_1") {
      return NextResponse.json({
        success: true,
        agentProgramEnabled: false,
        activeReferralMode: settings.activeReferralMode,
        packages: [],
      });
    }

    const packages = await prisma.agentPackage.findMany({
      where: {
        isActive: true,
        level: {
          in: ["PREMIUM", "ADVANCE", "ULTIMATE"],
        },
      },
      orderBy: {
        sortOrder: "asc",
      },
      select: {
        level: true,
        name: true,
        price: true,
        quota: true,
        commissionRate: true,
        profitShareUnits: true,
        contractMonths: true,
        isActive: true,
      },
    });

    return NextResponse.json({
      success: true,
      agentProgramEnabled: true,
      activeReferralMode: settings.activeReferralMode,
      packages: packages.map((item) => ({
        ...item,
        commissionRate:
          settings.agentMarginRates[item.level] ?? item.commissionRate,
      })),
    });
  } catch (error) {
    console.error("GET AGENT PACKAGES ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Gagal mengambil data paket agen.",
      },
      { status: 500 }
    );
  }
}
