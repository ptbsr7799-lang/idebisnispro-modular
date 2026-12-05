import type { ProjectModule } from "@/modules/registry";
import type { DatabaseModelOwnership } from "@/modules/database/model-ownership";


export interface ModuleDisableEligibility {
  canDisable: boolean;
  lockReason: string | null;
  activeDependents: string[];
}

export function getTransitiveModuleDependencies(
  projectModule: ProjectModule,
  allModules: readonly ProjectModule[]
): string[] {
  const modulesById = new Map(allModules.map((item) => [item.id, item]));
  const dependencies = new Set<string>();
  const visited = new Set<string>();

  function visit(moduleId: string) {
    if (visited.has(moduleId)) return;
    visited.add(moduleId);
    const current = modulesById.get(moduleId);
    if (!current) return;
    for (const dependencyId of current.dependencies) {
      dependencies.add(dependencyId);
      visit(dependencyId);
    }
  }

  visit(projectModule.id);
  dependencies.delete(projectModule.id);
  return [...dependencies];
}

export function evaluateModuleDisableEligibility(
  projectModule: ProjectModule,
  allModules: readonly ProjectModule[],
  enabledById: ReadonlyMap<string, boolean>,
  databaseOwnership: readonly DatabaseModelOwnership[]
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
  const hasIsolatedData = ownedModels.every((item) => {
    if (item.status === "isolated") return item.consumers.length === 0;
    if (item.status === "shared-legacy") {
      return item.consumers.every((consumerId) => enabledById.get(consumerId) === false);
    }
    return false;
  });
  const hasCompleteBoundaries =
    projectModule.uiGuarded === true &&
    projectModule.apiGuarded === true &&
    projectModule.dataOwned === true &&
    hasIsolatedData;

  let lockReason: string | null = null;
  if (projectModule.disablePolicy === "never") {
    lockReason = "Modul infrastruktur inti tidak boleh dinonaktifkan.";
  } else if (projectModule.lifecycle !== "modularized") {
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
