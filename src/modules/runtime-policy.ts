import type { ProjectModule } from "@/modules/registry";

export interface ModuleDisableEligibility {
  canDisable: boolean;
  lockReason: string | null;
  activeDependents: string[];
}

export function evaluateModuleDisableEligibility(
  projectModule: ProjectModule,
  allModules: readonly ProjectModule[],
  enabledById: ReadonlyMap<string, boolean>
): ModuleDisableEligibility {
  const activeDependents = allModules
    .filter(
      (candidate) =>
        candidate.dependencies.includes(projectModule.id) &&
        (enabledById.get(candidate.id) ?? true)
    )
    .map((candidate) => candidate.name);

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
    lockReason = "Masih digunakan oleh modul aktif: " + activeDependents.join(", ") + ".";
  }

  return {
    canDisable: lockReason === null,
    lockReason,
    activeDependents,
  };
}
