import { prisma } from "@/modules/database/server/prisma";
import { DEFAULT_BONUS_SETTINGS, normalizeBonusSettings } from "./bonus-settings-policy";

export * from "./bonus-settings-policy";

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

  const settings = normalizeBonusSettings(record.settings);
  return { settings, updatedAt: record.updatedAt };
}
