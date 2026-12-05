import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/auth";
import {
  PROJECT_MODULES,
  PROJECT_RISKS,
  getModuleRegistrySummary,
  type ModuleLifecycle,
} from "@/modules/registry";
import styles from "./project-structure.module.css";
import ModuleRuntimeControls from "./module-runtime-controls";
import { listProjectModuleRuntimeStatus } from "@/modules/runtime";
import { DATABASE_MODEL_OWNERSHIP } from "@/modules/database/model-ownership";

export const dynamic = "force-dynamic";

const lifecycleLabels: Record<ModuleLifecycle, string> = {
  "legacy-integrated": "Belum dimodularisasi",
  modularized: "Sudah modular",
  planned: "Dalam rencana",
};

const dataStatusLabels: Record<string, string> = {
  isolated: "Terisolasi",
  "shared-legacy": "Dipakai lintas modul",
  "mapped-legacy": "Pemetaan perlu diverifikasi",
};

export default async function ProjectStructurePage() {
  const cookieStore = await cookies();
  const session = verifySessionToken(cookieStore.get(SESSION_COOKIE)?.value);
  if (!session) redirect("/admin/login");

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { role: true },
  });
  if (!user || user.role !== "ADMIN") redirect("/admin/login");

  const summary = getModuleRegistrySummary();
  const areas = [...new Set(PROJECT_MODULES.map((module) => module.area))];
  const sharedDataModels = DATABASE_MODEL_OWNERSHIP.filter((item) => item.status === "shared-legacy").length;
  const mappedDataModels = DATABASE_MODEL_OWNERSHIP.filter((item) => item.status === "mapped-legacy").length;
  const isolatedDataModels = DATABASE_MODEL_OWNERSHIP.filter((item) => item.status === "isolated").length;
  let runtimeStatuses;
  try {
    runtimeStatuses = await listProjectModuleRuntimeStatus();
  } catch {
    runtimeStatuses = PROJECT_MODULES.map((module) => ({
      id: module.id,
      name: module.name,
      enabled: true,
      canDisable: false,
      lockReason: "Tabel pengaturan modul belum tersedia. Jalankan migrasi database terlebih dahulu.",
      updatedAt: null,
    }));
  }

  return (
    <div className={styles.page}>
      <div className={styles.heading}>
        <div>
          <span className={styles.eyebrow}>PROJECT GOVERNANCE</span>
          <h1>Struktur & Progres Proyek</h1>
          <p>
            Peta modul, dependensi, titik masuk kode, API, dan daftar pengujian
            untuk migrasi IdeBisnisPro menjadi sistem modular.
          </p>
        </div>
        <span className={styles.version}>Registry v1</span>
      </div>

      <div className={styles.notice}>
        <strong>{summary.implementationComplete ? "Migrasi modular selesai" : `Migrasi masih berlangsung — ${summary.modularized} dari ${summary.total} modul sudah modular.`}</strong>
        <span>
          Sejumlah frontend factory, service server, dan endpoint sudah dipisahkan.
          Integrasi kompatibilitas, batas API, kepemilikan data, dan pengujian
          keamanan/regresi masih harus diselesaikan. Angka 100% hanya diberikan
          setelah seluruh modul modular, tes wajib lulus, dan risiko tinggi ditutup.
        </span>
      </div>

      <ModuleRuntimeControls initialModules={runtimeStatuses} />

      <section className={styles.ownershipNotice}>
        <div>
          <strong>Kepemilikan data dan batas modul</strong>
          <p>{DATABASE_MODEL_OWNERSHIP.length} model Prisma sudah memiliki pemilik logis: {isolatedDataModels} terisolasi, {mappedDataModels} masih berstatus legacy, dan {sharedDataModels} memiliki konsumen lintas modul. Modul hanya dapat dinonaktifkan jika seluruh model miliknya terisolasi atau semua konsumennya sudah nonaktif, dependensi aman, dan tes wajib lulus.</p>
        </div>
      </section>

      <section className={styles.metrics} aria-label="Ringkasan progres">
        <article className={styles.metric}>
          <span>Total modul</span>
          <strong>{summary.total}</strong>
        </article>
        <article className={styles.metric}>
          <span>Sudah modular</span>
          <strong>{summary.modularized}</strong>
        </article>
        <article className={styles.metric}>
          <span>Masih terintegrasi</span>
          <strong>{summary.legacy}</strong>
        </article>
        <article className={styles.metric}>
          <span>Progres modularisasi</span>
          <strong>{summary.modularizationProgress}%</strong>
        </article>
      </section>

      <section className={styles.progressPanel}>
        <div className={styles.progressHeader}>
          <div>
            <h2>Progres keseluruhan</h2>
            <p>Angka 100% mensyaratkan semua modul modular, seluruh tes wajib lulus, dan seluruh risiko tinggi ditutup.</p>
          </div>
          <strong>{summary.modularizationProgress}%</strong>
        </div>
        <div className={styles.progressTrack}>
          <span style={{ width: `${summary.modularizationProgress}%` }} />
        </div>
        <div className={styles.testSummary}>
          <span>{summary.totalTests} skenario uji terdaftar</span>
          <span>{summary.passedTests} lulus tercatat</span>\n          <span>Tes wajib: {summary.requiredTestsPassed}/{summary.requiredTestsTotal} lulus</span>
          <span>Pengujian laptop: belum dijalankan</span>
        </div>
      </section>

      {areas.map((area) => {
        const modules = PROJECT_MODULES.filter((module) => module.area === area);
        return (
          <section className={styles.area} key={area}>
            <div className={styles.areaHeading}>
              <h2>{area}</h2>
              <span>{modules.length} modul</span>
            </div>
            <div className={styles.moduleList}>
              {modules.map((module) => {
                const ownedModels = DATABASE_MODEL_OWNERSHIP.filter((item) => item.owner === module.id);
                return (
                <article className={styles.moduleCard} key={module.id}>
                  <div className={styles.moduleTop}>
                    <div>
                      <h3>{module.name}</h3>
                      <code>{module.id}</code>
                    </div>
                    <span className={styles.legacyStatus}>
                      {lifecycleLabels[module.lifecycle]}
                    </span>
                  </div>
                  <p className={styles.description}>{module.description}</p>
                  <div className={styles.moduleProgress}>
                    <div className={styles.progressTrack}>
                      <span style={{ width: `${module.modularizationProgress}%` }} />
                    </div>
                    <strong>{module.modularizationProgress}%</strong>
                  </div>
                  <div className={styles.details}>
                    <div>
                      <b>Model database ({ownedModels.length})</b>
                      {ownedModels.length ? ownedModels.map((item) => (
                        <span className={styles.modelItem} key={item.model}>
                          <code>{item.model}</code>
                          <small>{dataStatusLabels[item.status]} · Konsumen: {item.consumers.length ? item.consumers.join(", ") : "Tidak ada"}</small>
                        </span>
                      )) : <span>Tidak memiliki model database langsung</span>}
                    </div>
                    <div>
                      <b>Titik masuk</b>
                      {module.entryPoints.length ? module.entryPoints.map((item) => <code key={item}>{item}</code>) : <span>Belum ditentukan</span>}
                    </div>
                    <div>
                      <b>API terkait</b>
                      {module.apiRoutes.length ? module.apiRoutes.map((item) => <code key={item}>{item}</code>) : <span>Tidak ada API khusus</span>}
                    </div>
                    <div>
                      <b>Dependensi</b>
                      {module.dependencies.length ? module.dependencies.map((item) => <code key={item}>{item}</code>) : <span>Tidak ada</span>}
                    </div>
                    <div>
                      <b>Pengujian</b>
                      {module.tests.map((test) => (
                        <span className={styles.testItem} key={test.id}>
                          <i aria-hidden="true" /> {test.name}
                          <small>{test.status === "passed" ? "Lulus" : test.status === "failed" ? "Gagal" : "Belum dijalankan"}</small>
                        </span>
                      ))}
                    </div>
                  </div>
                </article>
                );
              })}
            </div>
          </section>
        );
      })}

      <section className={styles.riskSection}>
        <div className={styles.areaHeading}>
          <h2>Risiko & perhatian proyek</h2>
          <span>{PROJECT_RISKS.filter((risk) => risk.status === "open").length} risiko terbuka</span>
        </div>
        <div className={styles.riskList}>
          {PROJECT_RISKS.map((risk) => (
            <article className={styles.riskCard} key={risk.id}>
              <div className={styles.riskHeader}>
                <span className={risk.level === "high" ? styles.highRisk : styles.mediumRisk}>
                  {risk.level === "high" ? "Risiko tinggi" : risk.level === "medium" ? "Risiko sedang" : "Risiko rendah"}
                </span>
                <code>{risk.id}</code>
              </div>
              <h3>{risk.title}</h3>
              <p><b>Dampak:</b> {risk.impact}</p>
              <p><b>Mitigasi:</b> {risk.mitigation}</p>
            </article>
          ))}
        </div>
      </section>

      <section className={styles.history}>
        <div>
          <h2>Riwayat perubahan kode</h2>
          <p>Riwayat commit disimpan di GitHub agar setiap perubahan dapat ditelusuri.</p>
        </div>
        <a href="https://github.com/ptbsr7799-lang/idebisnispro-modular/commits/feature/modular-architecture-foundation" target="_blank" rel="noreferrer">
          Buka riwayat commit
        </a>
      </section>

      <section className={styles.rules}>
        <h2>Aturan kelulusan modul</h2>
        <ul>
          <li>Modul memiliki batas kode, konfigurasi, UI, API, hak akses, dan dependensi yang terdokumentasi.</li>
          <li>Penonaktifan modul harus memutus akses melalui UI dan server/API, bukan hanya menyembunyikan menu.</li>
          <li>Penghapusan permanen hanya boleh dilakukan setelah audit seluruh dependensi dan data.</li>
          <li>Status 100% hanya diberikan jika implementasi selesai, semua tes wajib lulus, dan tidak ada regresi atau risiko kritis terbuka.</li>
        </ul>
      </section>
    </div>
  );
}
