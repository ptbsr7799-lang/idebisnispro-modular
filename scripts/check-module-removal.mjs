import { PrismaClient } from "@prisma/client";
import { PROJECT_MODULES } from "../src/modules/registry.ts";
import { DATABASE_MODEL_OWNERSHIP } from "../src/modules/database/model-ownership.ts";
import { evaluateModuleRemovalEligibility } from "../src/modules/core-platform/server/removal-policy.ts";

const moduleId = process.argv[2];
if (!moduleId) {
  process.stderr.write("Pemakaian: npm run module:remove:check -- <module-id>\n");
  process.exit(1);
}

const prisma = new PrismaClient();
try {
  const settings = await prisma.projectModuleSetting.findMany({ select: { id: true, enabled: true } });
  const enabledById = new Map(PROJECT_MODULES.map((item) => [item.id, true]));
  for (const setting of settings) enabledById.set(setting.id, setting.enabled);

  const result = evaluateModuleRemovalEligibility(
    moduleId,
    PROJECT_MODULES,
    DATABASE_MODEL_OWNERSHIP,
    enabledById
  );

  if (!result.canRemove) {
    process.stdout.write(`Modul "${moduleId}" BELUM SIAP DIHAPUS:\n`);
    for (const blocker of result.blockers) process.stdout.write(" - " + blocker + "\n");
    process.exitCode = 1;
  } else {
    process.stdout.write(`Modul "${moduleId}" memenuhi pemeriksaan awal penghapusan.\n`);
    process.stdout.write("Penghapusan kode tetap harus dilakukan melalui Pull Request dan persetujuan owner.\n");
    process.stdout.write("Sebelum merge: arsipkan data yang diperlukan, periksa foreign key/migration, hapus route dan UI, perbarui registry, lalu jalankan seluruh CI.\n");
  }
} catch (error) {
  process.stderr.write("Pemeriksaan penghapusan gagal. Pastikan DATABASE_URL valid dan migrasi ProjectModuleSetting sudah diterapkan.\n");
  process.stderr.write((error instanceof Error ? error.message : String(error)) + "\n");
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
