import type { ProjectModule } from "@/modules/registry";


export interface ModuleDisableEligibility {
  canDisable: boolean;
  lockReason: string | null;
  activeDependents: string[];
}

export interface ModuleDatabaseOwnership {
  owner: string;
  consumers: readonly string[];
  status: "mapped-legacy" | "shared-legacy" | "isolated";
}

export function evaluateModuleDisableEligibility(
  projectModule: ProjectModule,
  allModules: readonly ProjectModule[],
  enabledById: ReadonlyMap<string, boolean>,
  databaseOwnership: readonly ModuleDatabaseOwnership[]
): ModuleDisableEligibility {
  const modulesById = new Map(allModules.map((item) => [item.id, item]));

  function dependsTransitivelyOn(moduleId: string, targetId: string, visited = new Set<string>()): boolean {
    if (visited.has(moduleId)) return false;
    visited.add(moduleId);
    const candidate = modulesById.get(moduleId);
    if (!candidate) return false;
    return candidate.dependencies.some(
      (dependencyId) =>
        dependencyId === targetId ||
        dependsTransitivelyOn(dependencyId, targetId, visited)
    );
  }

  const activeDependents = allModules
    .filter(
      (candidate) =>
        candidate.id !== projectModule.id &&
        (enabledById.get(candidate.id) ?? true) &&
        dependsTransitivelyOn(candidate.id, projectModule.id)
    )
    .map((candidate) => candidate.name);

  const requiredTestsPassed = projectModule.tests.every(
    (test) => !test.required || test.status === "passed"
  );
  const ownedModels = databaseOwnership.filter((item) => item.owner === projectModule.id);
  const hasIsolatedData = ownedModels.every(
    (item) => item.status === "isolated" && item.consumers.length === 0
  );
  const hasCompleteBoundaries =
    projectModule.uiGuarded === true &&
    projectModule.apiGuarded === true &&
    projectModule.dataOwned === true &&
    hasIsolatedData;

  let lockReason: string | null = null;
  if (projectModule.lifecycle !== "modularized") {
    lockReason = "Modularisasi dan migrasi modul belum dinyatakan selesai.";
  } else if (!hasCompleteBoundaries) {
    lockReason = "Batas UI, API/server, dan isolasi seluruh model data milik modul belum tervalidasi.";
  } else if (!requiredTestsPassed) {
    lockReason = "Masih ada pengujian wajib yang belum lulus.";
  } else if (activeDependents.length > 0) {
    lockReason = "Masih digunakan oleh modul aktif: " + activeDependents.join(", ") + ".";
  }

  return {
    canDisable: lockReason === null,
    lockReason,
    activeDependents,
  };
}
