import { prisma } from "@/lib/prisma";
import { PROJECT_MODULES, getProjectModule } from "@/modules/registry";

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
    const activeDependents = PROJECT_MODULES.filter(
      (candidate) =>
        candidate.dependencies.includes(projectModule.id) &&
        (enabledById.get(candidate.id) ?? true)
    );
    const requiredTestsPassed = projectModule.tests.every(
      (test) => !test.required || test.status === "passed"
    );
    const hasCompleteBoundaries =
      projectModule.uiGuarded === true &&
      projectModule.apiGuarded === true &&
      projectModule.dataOwned === true;

    let lockReason: string | null = null;
    if (projectModule.lifecycle !== "modularized") {
      lockReason = "Modularisasi dan migrasi modul belum dinyatakan selesai.";
    } else if (!hasCompleteBoundaries) {
      lockReason = "Batas UI, API/server, dan kepemilikan data belum tervalidasi.";
    } else if (!requiredTestsPassed) {
      lockReason = "Masih ada pengujian wajib yang belum lulus.";
    } else if (activeDependents.length > 0) {
      lockReason = "Masih digunakan oleh modul aktif: " + activeDependents.map((item) => item.name).join(", ") + ".";
    }

    return {
      id: projectModule.id,
      name: projectModule.name,
      enabled,
      canDisable: enabled && lockReason === null,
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
    const dependencyStates = await Promise.all(
      projectModule.dependencies.map(async (dependencyId) => ({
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
