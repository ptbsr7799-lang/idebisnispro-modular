
import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/modules/database/server/prisma";
import { getBonusSettings } from "@/modules/referral-policy/server/bonus-settings";
import {
  SESSION_COOKIE,
  verifySessionToken,
} from "@/modules/authentication/server/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TIME_ZONE_OFFSET = 7;

type DatabaseTransaction = Prisma.TransactionClient;

type PreviewAgent = {
  agentId: string;
  name: string;
  email: string;
  contractId: string;
  packageLevel: string;
  packageName: string;
  profitShareUnits: number;
  amount: number;
};

function getWibYearStart(year: number) {
  return new Date(
    Date.UTC(year, 0, 1) - TIME_ZONE_OFFSET * 60 * 60 * 1000
  );
}

function getWibNextYearStart(year: number) {
  return new Date(
    Date.UTC(year + 1, 0, 1) - TIME_ZONE_OFFSET * 60 * 60 * 1000
  );
}

/**
 * Mengubah tanggal YYYY-MM-DD menjadi batas akhir hari
 * pukul 23:59:59.999 WIB dalam UTC.
 */
function parseDeterminationDate(value: string, year: number) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return null;
  }

  const [inputYear, inputMonth, inputDay] = value
    .split("-")
    .map(Number);

  if (inputYear !== year) return null;

  const checkDate = new Date(
    Date.UTC(inputYear, inputMonth - 1, inputDay)
  );

  if (
    checkDate.getUTCFullYear() !== inputYear ||
    checkDate.getUTCMonth() !== inputMonth - 1 ||
    checkDate.getUTCDate() !== inputDay
  ) {
    return null;
  }

  return new Date(
    Date.UTC(
      inputYear,
      inputMonth - 1,
      inputDay,
      23 - TIME_ZONE_OFFSET,
      59,
      59,
      999
    )
  );
}

async function getAdmin(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;

  if (!token) return null;

  const session = await verifySessionToken(token);

  if (!session?.userId) return null;

  const admin = await prisma.user.findUnique({
    where: { id: session.userId },
    select: {
      id: true,
      role: true,
    },
  });

  if (!admin || admin.role !== "ADMIN") {
    return null;
  }

  return admin;
}

/**
 * Mengambil laba bersih tahunan dan menghitung hak profit sharing.
 * Perhitungan pemasukan, komisi, dan biaya operasional mengikuti
 * aturan pada API laporan keuangan.
 */
async function buildPreview(
  db: DatabaseTransaction,
  year: number,
  determinationAt: Date,
  bonusSettings: Awaited<ReturnType<typeof getBonusSettings>>["settings"]
) {
  const yearStart = getWibYearStart(year);
  const nextYearStart = getWibNextYearStart(year);

  // 1. Pemasukan dari order yang sudah PAID.
  const orders = await db.order.findMany({
    where: {
      status: "PAID",
      verifiedAt: {
        gte: yearStart,
        lt: nextYearStart,
      },
    },
    select: {
      totalAmount: true,
    },
  });

  const totalCashIn = orders.reduce(
    (total, order) => total + order.totalAmount,
    0
  );

  // 2. Beban komisi referral dan penjualan agen.
  // Tidak menghitung Order.agentCommissionAmount lagi agar
  // komisi tidak terhitung dua kali.
  const commissions = await db.commission.findMany({
    where: {
      createdAt: {
        gte: yearStart,
        lt: nextYearStart,
      },
    },
    select: {
      amount: true,
    },
  });

  const totalCommissionExpense = commissions.reduce(
    (total, commission) => total + commission.amount,
    0
  );

  // 3. Biaya operasional yang dicatat pada laporan keuangan.
  const expenses = await db.monthlyOperatingExpense.findMany({
    where: {
      year,
    },
    select: {
      amount: true,
    },
  });

  const totalOperatingExpense = expenses.reduce(
    (total, expense) => total + expense.amount,
    0
  );

  // 4. Laba bersih tahunan.
  // Penarikan komisi yang sudah dibayar tidak dikurangkan lagi,
  // karena komisi sudah dicatat sebagai beban saat dibuat.
  const totalNetProfit =
    totalCashIn -
    totalCommissionExpense -
    totalOperatingExpense;

  // 5. Pool pembagian profit mengikuti pengaturan Admin.
  const totalPool = Math.floor(
    Math.max(0, totalNetProfit) *
      (bonusSettings.annualIncentive.poolPercent / 100)
  );

  // 6. Ambil paket yang memiliki hak saham profit sharing.
  // Bobot saham mengikuti pengaturan Admin, dengan fallback data paket lama.
  const packages = await db.agentPackage.findMany({
    where: {
      level: { in: ["PREMIUM", "ADVANCE", "ULTIMATE"] },
    },
    select: {
      level: true,
      name: true,
      profitShareUnits: true,
    },
  });

  const packageMap = new Map(
    packages.map((item) => [
      item.level,
      {
        ...item,
        profitShareUnits:
          bonusSettings.annualIncentive.packageShares[item.level] ??
          item.profitShareUnits,
      },
    ])
  );

  const packageLevels = packages.map((item) => item.level);

  let eligibleContracts: Array<{
    id: string;
    userId: string;
    packageLevel: string;
    startAt: Date;
    endAt: Date;
    user: {
      id: string;
      name: string;
      email: string;
    };
  }> = [];

  if (packageLevels.length > 0) {
    eligibleContracts = await db.agentContract.findMany({
      where: {
        packageLevel: {
          in: packageLevels,
        },
        status: {
          in: ["ACTIVE", "EXPIRED"],
        },
        activatedAt: {
          not: null,
        },
        startAt: {
          lte: determinationAt,
        },
        endAt: {
          gt: determinationAt,
        },
      },
      orderBy: [
        {
          startAt: "desc",
        },
        {
          createdAt: "desc",
        },
      ],
      select: {
        id: true,
        userId: true,
        packageLevel: true,
        startAt: true,
        endAt: true,
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });
  }

  // 7. Satu agen hanya memperoleh saham dari satu kontrak
  // yang berlaku pada tanggal penentuan.
  // Kontrak terbaru diprioritaskan jika ditemukan data tumpang tindih.
  const selectedContracts = new Map<
    string,
    (typeof eligibleContracts)[number]
  >();

  for (const contract of eligibleContracts) {
    if (!selectedContracts.has(contract.userId)) {
      selectedContracts.set(contract.userId, contract);
    }
  }

  const eligibleAgents: PreviewAgent[] = [];

  for (const contract of selectedContracts.values()) {
    const packageInfo = packageMap.get(
      contract.packageLevel as (typeof packages)[number]["level"]
    );

    if (!packageInfo || packageInfo.profitShareUnits <= 0) {
      continue;
    }

    eligibleAgents.push({
      agentId: contract.user.id,
      name: contract.user.name,
      email: contract.user.email,
      contractId: contract.id,
      packageLevel: contract.packageLevel,
      packageName: packageInfo.name,
      profitShareUnits: packageInfo.profitShareUnits,
      amount: 0,
    });
  }

  // 8. Hitung total saham.
  const totalShares = eligibleAgents.reduce(
    (total, agent) => total + agent.profitShareUnits,
    0
  );

  // Nilai per saham dibulatkan ke bawah dalam rupiah.
  const valuePerShare =
    totalShares > 0
      ? Math.floor(totalPool / totalShares)
      : 0;

  // 9. Hitung hak masing-masing agen.
  for (const agent of eligibleAgents) {
    agent.amount =
      agent.profitShareUnits * valuePerShare;
  }

  eligibleAgents.sort(
    (a, b) =>
      b.profitShareUnits - a.profitShareUnits ||
      a.name.localeCompare(b.name)
  );

  const totalAllocated = eligibleAgents.reduce(
    (total, agent) => total + agent.amount,
    0
  );

  const roundingRemainder = totalPool - totalAllocated;

  return {
    year,
    determinationAt: determinationAt.toISOString(),
    determinationDate: determinationAt.toISOString().slice(0, 10),

    financial: {
      totalCashIn,
      totalCommissionExpense,
      totalOperatingExpense,
      totalNetProfit,
    },

    profitSharing: {
      percentage: bonusSettings.annualIncentive.poolPercent,
      totalPool,
      totalShares,
      valuePerShare,
      totalAllocated,
      roundingRemainder,
      eligibleAgentCount: eligibleAgents.length,
    },

    agents: eligibleAgents,
  };
}

// ======================================================
// GET: PRATINJAU PEMBAGIAN PROFIT TAHUNAN
// ======================================================

export async function GET(request: NextRequest) {
  try {
    const admin = await getAdmin(request);

    if (!admin) {
      return NextResponse.json(
        {
          success: false,
          message: "Akses admin ditolak.",
        },
        { status: 403 }
      );
    }

    const { settings: bonusSettings } = await getBonusSettings();
    if (bonusSettings.activeReferralMode === "LEVEL_1") {
      return NextResponse.json(
        { success: false, code: "ANNUAL_POOL_DISABLED", message: "Insentif tahunan tidak aktif pada Mode 1." },
        { status: 403 }
      );
    }

    const searchParams = request.nextUrl.searchParams;

    const year = Number(
      searchParams.get("year") || new Date().getFullYear()
    );

    if (
      !Number.isInteger(year) ||
      year < 2000 ||
      year > 2100
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Tahun tidak valid.",
        },
        { status: 400 }
      );
    }

    const determinationDate =
      searchParams.get("determinationDate") ||
      `${year}-12-31`;

    const determinationAt = parseDeterminationDate(
      determinationDate,
      year
    );

    if (!determinationAt) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Tanggal penentuan tidak valid atau tidak sesuai dengan tahun laporan.",
        },
        { status: 400 }
      );
    }

    const [preview, existingPool] = await Promise.all([
      prisma.$transaction((tx) =>
        buildPreview(tx, year, determinationAt, bonusSettings)
      ),

      prisma.yearlyRoyaltyPool.findUnique({
        where: { year },
        select: {
          id: true,
          year: true,
          totalNetProfit: true,
          totalShares: true,
          valuePerShare: true,
          determinationAt: true,
          finalizedBy: true,
          distributedAt: true,
          auditSnapshot: true,
        },
      }),
    ]);

    // Jika sudah difinalisasi, gunakan snapshot historis.
    // Jangan menghitung ulang berdasarkan data kontrak terbaru.
    const frozenSnapshot =
      existingPool?.distributedAt && existingPool.auditSnapshot
        ? (existingPool.auditSnapshot as unknown as {
            year: number;
            determinationAt: string;
            financial: typeof preview.financial;
            profitSharing: typeof preview.profitSharing;
            agents: typeof preview.agents;
          })
        : null;

    const responseData = frozenSnapshot
      ? {
          ...preview,
          year: frozenSnapshot.year,
          determinationAt: frozenSnapshot.determinationAt,
          determinationDate:
            frozenSnapshot.determinationAt.slice(0, 10),
          financial: frozenSnapshot.financial,
          profitSharing: frozenSnapshot.profitSharing,
          agents: frozenSnapshot.agents,
        }
      : preview;

    return NextResponse.json({
      success: true,
      data: {
        ...responseData,
        finalization: {
          isFinalized: Boolean(existingPool?.distributedAt),
          distributedAt:
            existingPool?.distributedAt?.toISOString() || null,
          finalizedBy: existingPool?.finalizedBy || null,
        },
      },
    });
  } catch (error) {
    console.error("YEARLY ROYALTY PREVIEW ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Gagal menghitung pratinjau pembagian profit tahunan.",
      },
      { status: 500 }
    );
  }
}

// ======================================================
// POST: FINALISASI PEMBAGIAN PROFIT TAHUNAN
// ======================================================

export async function POST(request: NextRequest) {
  try {
    const admin = await getAdmin(request);

    if (!admin) {
      return NextResponse.json(
        {
          success: false,
          message: "Akses admin ditolak.",
        },
        { status: 403 }
      );
    }

    const { settings: bonusSettings } = await getBonusSettings();
    if (bonusSettings.activeReferralMode === "LEVEL_1") {
      return NextResponse.json(
        { success: false, code: "ANNUAL_POOL_DISABLED", message: "Insentif tahunan tidak aktif pada Mode 1." },
        { status: 403 }
      );
    }

    const body = await request.json();

    const year = Number(body.year);
    const determinationDate = String(
      body.determinationDate || ""
    );

    if (
      !Number.isInteger(year) ||
      year < 2000 ||
      year > 2100
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Tahun tidak valid.",
        },
        { status: 400 }
      );
    }

    const determinationAt = parseDeterminationDate(
      determinationDate,
      year
    );

    if (!determinationAt) {
      return NextResponse.json(
        {
          success: false,
          message: "Tanggal penentuan tidak valid.",
        },
        { status: 400 }
      );
    }

    const result = await prisma.$transaction(
      async (tx) => {
        // Periksa apakah tahun ini sudah pernah difinalisasi.
        const existingPool =
          await tx.yearlyRoyaltyPool.findUnique({
            where: { year },
          });

        if (existingPool?.distributedAt) {
          throw new Error(
            "FINALIZED: Pembagian profit tahun ini sudah difinalisasi dan dikunci."
          );
        }

        // Seluruh perhitungan diulang di server saat finalisasi.
        // Data dari browser tidak digunakan sebagai sumber nominal.
        const preview = await buildPreview(
          tx,
          year,
          determinationAt,
          bonusSettings
        );

        if (preview.profitSharing.totalShares <= 0) {
          throw new Error(
            "Tidak ada agen yang memenuhi syarat pada tanggal penentuan."
          );
        }

        const distributedAt = new Date();

        const auditSnapshot = {
          version: 1,
          finalizedAt: distributedAt.toISOString(),
          finalizedBy: admin.id,
          year,
          determinationAt: determinationAt.toISOString(),
          financial: preview.financial,
          profitSharing: preview.profitSharing,
          agents: preview.agents,
          rules: {
            profitSharePercentage: bonusSettings.annualIncentive.poolPercent,
            packageShares: bonusSettings.annualIncentive.packageShares,
            eligibility:
              "Kontrak teraktivasi, status ACTIVE atau EXPIRED, startAt <= tanggal penentuan dan endAt > tanggal penentuan.",
            packageShareSource:
              "BonusSetting.annualIncentive.packageShares",
            netProfitFormula:
              "Pemasukan PAID - beban komisi - biaya operasional.",
            withdrawalTreatment:
              "Penarikan komisi yang dibayar tidak dihitung sebagai beban kedua.",
            rounding:
              "Nilai per saham dibulatkan ke bawah ke rupiah penuh. Sisa pembulatan tidak dialokasikan.",
          },
        } as Prisma.InputJsonValue;

        const poolData = {
          totalNetProfit: preview.financial.totalNetProfit,
          totalShares: preview.profitSharing.totalShares,
          valuePerShare: preview.profitSharing.valuePerShare,
          determinationAt,
          finalizedBy: admin.id,
          auditSnapshot,
          distributedAt,
        };

        const pool = existingPool
          ? await tx.yearlyRoyaltyPool.update({
              where: { id: existingPool.id },
              data: poolData,
            })
          : await tx.yearlyRoyaltyPool.create({
              data: {
                id: randomUUID(),
                year,
                ...poolData,
              },
            });

        // Hapus distribusi lama hanya jika pool belum difinalisasi.
        await tx.yearlyRoyaltyDistribution.deleteMany({
          where: {
            poolId: pool.id,
          },
        });

        if (preview.agents.length > 0) {
          await tx.yearlyRoyaltyDistribution.createMany({
            data: preview.agents.map((agent) => ({
              id: randomUUID(),
              poolId: pool.id,
              agentId: agent.agentId,
              shares: agent.profitShareUnits,
              amount: agent.amount,
            })),
          });
        }

        return {
          poolId: pool.id,
          year,
          determinationAt: determinationAt.toISOString(),
          distributedAt: distributedAt.toISOString(),
          totalNetProfit: preview.financial.totalNetProfit,
          totalPool: preview.profitSharing.totalPool,
          totalShares: preview.profitSharing.totalShares,
          valuePerShare: preview.profitSharing.valuePerShare,
          totalAllocated: preview.profitSharing.totalAllocated,
          roundingRemainder:
            preview.profitSharing.roundingRemainder,
          eligibleAgentCount:
            preview.profitSharing.eligibleAgentCount,
          agents: preview.agents,
        };
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        maxWait: 10000,
        timeout: 20000,
      }
    );

    return NextResponse.json({
      success: true,
      message:
        "Pembagian profit tahunan berhasil difinalisasi dan dikunci.",
      data: result,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "";

    if (
      message.startsWith("FINALIZED:") ||
      message.includes("Tidak ada agen")
    ) {
      return NextResponse.json(
        {
          success: false,
          message: message.replace("FINALIZED: ", ""),
        },
        { status: 400 }
      );
    }

    console.error("YEARLY ROYALTY FINALIZATION ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message:
          "Finalisasi pembagian profit gagal. Periksa log server.",
      },
      { status: 500 }
    );
  }
}
