import { prisma } from "@/modules/database/server/prisma";
import { PROJECT_MODULES, getProjectModule } from "@/modules/registry";
import { evaluateModuleDisableEligibility, getTransitiveModuleDependencies } from "@/modules/core-platform/server/runtime-policy";
import { DATABASE_MODEL_OWNERSHIP } from "@/modules/database/model-ownership";

export interface ProjectModuleRuntimeStatus {
  id: string;
  name: string;
  enabled: boolean;
  canDisable: boolean;
  lockReason: string | null;
  updatedAt: Date | null;
}

export async function listProjectModuleRuntimeStatus(): Promise<ProjectModuleRuntimeStatus[]> {
  const settings = await prisma.projectModuleSetting.findMany({
    select: { id: true, enabled: true, updatedAt: true },
  });
  const settingsById = new Map(settings.map((setting) => [setting.id, setting]));
  const enabledById = new Map(
    PROJECT_MODULES.map((projectModule) => [
      projectModule.id,
      settingsById.get(projectModule.id)?.enabled ?? true,
    ])
  );

  return PROJECT_MODULES.map((projectModule) => {
    const enabled = enabledById.get(projectModule.id) ?? true;
    const eligibility = evaluateModuleDisableEligibility(projectModule, PROJECT_MODULES, enabledById, DATABASE_MODEL_OWNERSHIP);
    const serverGuardConfigured = Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
    const lockReason = eligibility.lockReason ?? (
      serverGuardConfigured ? null : "Kredensial server-side module guard belum dikonfigurasi."
    );

    return {
      id: projectModule.id,
      name: projectModule.name,
      enabled,
      canDisable: enabled && eligibility.canDisable && serverGuardConfigured,
      lockReason,
      updatedAt: settingsById.get(projectModule.id)?.updatedAt ?? null,
    };
  });
}

export async function isProjectModuleEnabled(moduleId: string): Promise<boolean> {
  const projectModule = getProjectModule(moduleId);
  if (!projectModule) return false;
  const setting = await prisma.projectModuleSetting.findUnique({
    where: { id: moduleId },
    select: { enabled: true },
  });
  return setting?.enabled ?? true;
}

export async function setProjectModuleEnabled(
  moduleId: string,
  enabled: boolean,
  updatedBy: string
) {
  const projectModule = getProjectModule(moduleId);
  if (!projectModule) {
    throw new Error("Modul tidak ditemukan di registry.");
  }

  if (enabled) {
    const dependencyIds = getTransitiveModuleDependencies(projectModule, PROJECT_MODULES);
    const dependencyStates = await Promise.all(
      dependencyIds.map(async (dependencyId) => ({
        dependencyId,
        enabled: await isProjectModuleEnabled(dependencyId),
      }))
    );
    const disabledDependencies = dependencyStates.filter((item) => !item.enabled);
    if (disabledDependencies.length > 0) {
      throw new Error(
        "Aktifkan dependensi terlebih dahulu: " +
          disabledDependencies.map((item) => item.dependencyId).join(", ")
      );
    }
  } else {
    if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
      throw new Error("Module API guard belum dikonfigurasi di environment server.");
    }
    const current = await prisma.projectModuleSetting.findUnique({
      where: { id: moduleId },
      select: { enabled: true },
    });
    if (current?.enabled === false) {
      return prisma.projectModuleSetting.findUniqueOrThrow({ where: { id: moduleId } });
    }
    const statuses = await listProjectModuleRuntimeStatus();
    const status = statuses.find((item) => item.id === moduleId);
    if (!status?.canDisable) {
      throw new Error(status?.lockReason || "Modul belum aman untuk dinonaktifkan.");
    }
  }

  return prisma.projectModuleSetting.upsert({
    where: { id: moduleId },
    create: { id: moduleId, enabled, updatedBy },
    update: { enabled, updatedBy },
  });
}
