export interface RemovalModule {
  id: string;
  lifecycle: string;
  disablePolicy?: "never" | "when-safe";
  dependencies?: readonly string[];
  tests?: readonly { required: boolean; status: string }[];
}

export interface RemovalModelOwnership {
  model: string;
  owner: string;
  status: string;
  consumers?: readonly string[];
}

export interface ModuleRemovalEligibility {
  canRemove: boolean;
  blockers: string[];
}

export function evaluateModuleRemovalEligibility(
  moduleId: string,
  modules: readonly RemovalModule[],
  modelOwnership: readonly RemovalModelOwnership[],
  enabledById: ReadonlyMap<string, boolean>
): ModuleRemovalEligibility {
  const blockers: string[] = [];
  const target = modules.find((item) => item.id === moduleId);
  if (!target) return { canRemove: false, blockers: [`Modul tidak ditemukan: ${moduleId}`] };

  if (target.disablePolicy === "never") {
    blockers.push("Modul inti dilindungi dan tidak boleh dihapus.");
  }
  if (target.lifecycle !== "modularized") {
    blockers.push("Modul belum mencapai status modularized.");
  }
  if (enabledById.get(moduleId) !== false) {
    blockers.push("Modul harus dinonaktifkan terlebih dahulu melalui Admin.");
  }

  const activeDependents = modules.filter((item) =>
    item.id !== moduleId &&
    (item.dependencies ?? []).includes(moduleId) &&
    enabledById.get(item.id) !== false
  );
  if (activeDependents.length) {
    blockers.push("Masih ada modul aktif yang bergantung: " + activeDependents.map((item) => item.id).join(", "));
  }

  const pendingTests = (target.tests ?? []).filter((test) => test.required && test.status !== "passed");
  if (pendingTests.length) {
    blockers.push("Pengujian wajib belum lulus: " + pendingTests.length);
  }

  const ownedModels = modelOwnership.filter((item) => item.owner === moduleId);
  const nonIsolatedModels = ownedModels.filter((item) => item.status !== "isolated");
  if (nonIsolatedModels.length) {
    blockers.push(
      "Model database belum terisolasi: " +
      nonIsolatedModels.map((item) => item.model + " (" + item.status + ")").join(", ")
    );
  }

  return { canRemove: blockers.length === 0, blockers };
}
