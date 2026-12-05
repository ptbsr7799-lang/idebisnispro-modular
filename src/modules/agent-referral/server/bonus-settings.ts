import { prisma } from "@/modules/database/server/prisma";

export type BonusSettings = {
  activeReferralMode: "LEVEL_1" | "LEVEL_4";
  agentReferralMode: "LEVEL_1" | "LEVEL_4";
  retail: {
    freeRate: number;
    activeCategoryRates: Record<string, number>;
    levelRates: number[];
  };
  agentReferral: {
    packageRates: Record<string, { level1Rate: number; levelRates: number[] }>;
  };
  agentMarginRates: Record<string, number>;
  annualIncentive: {
    poolPercent: number;
    packageShares: Record<string, number>;
  };
  monthlyPersonalBonus: {
    thresholds: Array<{ minimumTurnover: number; rate: number }>;
  };
  other: Record<string, unknown>;
};

export const DEFAULT_BONUS_SETTINGS: BonusSettings = {
  activeReferralMode: "LEVEL_1",
  agentReferralMode: "LEVEL_1",
  retail: {
    freeRate: 5,
    activeCategoryRates: {
      UMUM: 10,
      LEVEL_1_PEMULA: 12,
      LEVEL_2_AUTOPILOT: 15,
      LEVEL_3_EKSPANSI: 18,
      LEVEL_4_CORPORATE: 20,
      PACKAGE_PROMO_1: 25,
      PACKAGE_PROMO_2: 30,
      PACKAGE_PROMO_3: 35,
    },
    levelRates: [10, 5, 3, 2],
  },
  agentReferral: {
    packageRates: {
      PREMIUM: { level1Rate: 30, levelRates: [10, 5, 3, 2] },
      ADVANCE: { level1Rate: 30, levelRates: [10, 5, 3, 2] },
      ULTIMATE: { level1Rate: 30, levelRates: [10, 5, 3, 2] },
    },
  },
  agentMarginRates: {
    PREMIUM: 15,
    ADVANCE: 20,
    ULTIMATE: 25,
  },
  annualIncentive: {
    poolPercent: 10,
    packageShares: { PREMIUM: 1, ADVANCE: 2, ULTIMATE: 3 },
  },
  monthlyPersonalBonus: {
    thresholds: [
      { minimumTurnover: 1_000_000, rate: 10 },
      { minimumTurnover: 5_000_000, rate: 20 },
      { minimumTurnover: 10_000_000, rate: 30 },
    ],
  },
  other: {},
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function validPercent(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 100;
}

export function validateBonusSettings(value: unknown): value is BonusSettings {
  if (!isRecord(value)) return false;
  if (value.activeReferralMode !== "LEVEL_1" && value.activeReferralMode !== "LEVEL_4") return false;
  if (value.agentReferralMode !== "LEVEL_1" && value.agentReferralMode !== "LEVEL_4") return false;

  const retail = value.retail;
  const agentReferral = value.agentReferral;
  const agentMarginRates = value.agentMarginRates;
  const annual = value.annualIncentive;
  const monthly = value.monthlyPersonalBonus;
  if (!isRecord(retail) || !isRecord(agentReferral) || !isRecord(agentMarginRates) || !isRecord(annual) || !isRecord(monthly)) return false;

  const packageKeys = ["PREMIUM", "ADVANCE", "ULTIMATE"];
  const categoryKeys = ["UMUM", "LEVEL_1_PEMULA", "LEVEL_2_AUTOPILOT", "LEVEL_3_EKSPANSI", "LEVEL_4_CORPORATE", "PACKAGE_PROMO_1", "PACKAGE_PROMO_2", "PACKAGE_PROMO_3"];

  const activeCategoryRates = retail.activeCategoryRates;
  const retailLevelRates = retail.levelRates;
  if (!validPercent(retail.freeRate) || !isRecord(activeCategoryRates) || !Array.isArray(retailLevelRates)) return false;
  if (retailLevelRates.length !== 4 || !retailLevelRates.every(validPercent)) return false;
  if (!categoryKeys.every((key) => validPercent(activeCategoryRates[key]))) return false;

  const packageRates = agentReferral.packageRates;
  if (!isRecord(packageRates)) return false;
  for (const key of packageKeys) {
    const packageRate = packageRates[key];
    if (!isRecord(packageRate)) return false;
    const levelRates = packageRate.levelRates;
    if (!validPercent(packageRate.level1Rate) || !Array.isArray(levelRates) || levelRates.length !== 4 || !levelRates.every(validPercent)) return false;
  }

  if (!packageKeys.every((key) => validPercent(agentMarginRates[key]))) return false;
  const packageShares = annual.packageShares;
  if (!validPercent(annual.poolPercent) || !isRecord(packageShares)) return false;
  if (!packageKeys.every((key) => typeof packageShares[key] === "number" && Number.isFinite(packageShares[key]) && packageShares[key] >= 0)) return false;

  if (!Array.isArray(monthly.thresholds) || monthly.thresholds.length !== 3) return false;
  if (!monthly.thresholds.every((item) => isRecord(item) &&
    typeof item.minimumTurnover === "number" && Number.isSafeInteger(item.minimumTurnover) && item.minimumTurnover >= 0 &&
    validPercent(item.rate))) return false;
  const thresholds = monthly.thresholds as Array<{minimumTurnover:number;rate:number}>;
  if (!(thresholds[0].minimumTurnover < thresholds[1].minimumTurnover &&
        thresholds[1].minimumTurnover < thresholds[2].minimumTurnover)) return false;

  return isRecord(value.other);
}

function normalizeSettings(stored: unknown): BonusSettings {
  const source = isRecord(stored) ? stored : {};
  const sourceRetail = isRecord(source.retail) ? source.retail : {};
  const sourceRates = isRecord(sourceRetail.activeCategoryRates) ? sourceRetail.activeCategoryRates : {};
  const oldCorporateRate = sourceRates.LEVEL_4_CORPORATE ?? sourceRates.LEVEL_4_IPO;
  const retail = {
    ...DEFAULT_BONUS_SETTINGS.retail,
    ...sourceRetail,
    freeRate: typeof sourceRetail.freeRate === "number" ? sourceRetail.freeRate : DEFAULT_BONUS_SETTINGS.retail.freeRate,
    activeCategoryRates: {
      ...DEFAULT_BONUS_SETTINGS.retail.activeCategoryRates,
      ...sourceRates,
      ...(typeof oldCorporateRate === "number" ? { LEVEL_4_CORPORATE: oldCorporateRate } : {}),
    },
    levelRates: Array.isArray(sourceRetail.levelRates) && sourceRetail.levelRates.length === 4
      ? sourceRetail.levelRates : DEFAULT_BONUS_SETTINGS.retail.levelRates,
  };
  const sourceAgentReferral = isRecord(source.agentReferral) ? source.agentReferral : {};
  const sourcePackageRates = isRecord(sourceAgentReferral.packageRates) ? sourceAgentReferral.packageRates : {};
  const packageRates: BonusSettings["agentReferral"]["packageRates"] = { ...DEFAULT_BONUS_SETTINGS.agentReferral.packageRates };
  for (const key of ["PREMIUM", "ADVANCE", "ULTIMATE"]) {
    const item = sourcePackageRates[key];
    if (isRecord(item)) {
      packageRates[key] = {
        level1Rate: typeof item.level1Rate === "number" ? item.level1Rate : 30,
        levelRates: Array.isArray(item.levelRates) && item.levelRates.length === 4 ? item.levelRates as number[] : [10, 5, 3, 2],
      };
    }
  }
  const sourceAnnual = isRecord(source.annualIncentive) ? source.annualIncentive : {};
  const sourceMonthly = isRecord(source.monthlyPersonalBonus) ? source.monthlyPersonalBonus : {};
  const monthlyThresholds = Array.isArray(sourceMonthly.thresholds) && sourceMonthly.thresholds.length === 3
    ? sourceMonthly.thresholds : DEFAULT_BONUS_SETTINGS.monthlyPersonalBonus.thresholds;
  return {
    ...DEFAULT_BONUS_SETTINGS,
    ...source,
    activeReferralMode: source.activeReferralMode === "LEVEL_4" ? "LEVEL_4" : "LEVEL_1",
    agentReferralMode: source.agentReferralMode === "LEVEL_4" ? "LEVEL_4" : "LEVEL_1",
    retail,
    agentReferral: { packageRates },
    agentMarginRates: {
      ...DEFAULT_BONUS_SETTINGS.agentMarginRates,
      ...(isRecord(source.agentMarginRates) ? source.agentMarginRates : {}),
    },
    annualIncentive: {
      poolPercent: typeof sourceAnnual.poolPercent === "number" ? sourceAnnual.poolPercent : 10,
      packageShares: {
        ...DEFAULT_BONUS_SETTINGS.annualIncentive.packageShares,
        ...(isRecord(sourceAnnual.packageShares) ? sourceAnnual.packageShares : {}),
      },
    },
    monthlyPersonalBonus: { thresholds: monthlyThresholds as BonusSettings["monthlyPersonalBonus"]["thresholds"] },
    other: isRecord(source.other) ? source.other : {},
  } as BonusSettings;
}

export async function getBonusSettings() {
  const record = await prisma.bonusSetting.upsert({
    where: { id: "global" },
    create: {
      id: "global",
      settings: JSON.parse(JSON.stringify(DEFAULT_BONUS_SETTINGS)),
    },
    update: {},
    select: { settings: true, updatedAt: true },
  });

  const settings = normalizeSettings(record.settings);
  return { settings, updatedAt: record.updatedAt };
}
