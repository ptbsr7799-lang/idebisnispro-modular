"use client";

import { useState } from "react";
import styles from "./project-structure.projectModule.css";

type RuntimeModule = {
  id: string;
  name: string;
  enabled: boolean;
  canDisable: boolean;
  lockReason: string | null;
};

export default function ModuleRuntimeControls({
  initialModules,
}: {
  initialModules: RuntimeModule[];
}) {
  const [modules, setModules] = useState(initialModules);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [message, setMessage] = useState("");

  async function toggleModule(projectModule: RuntimeModule) {
    const nextEnabled = !projectModule.enabled;
    if (projectModule.enabled && !projectModule.canDisable) return;

    setPendingId(projectModule.id);
    setMessage("");
    try {
      const response = await fetch("/api/admin/project-modules", {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ moduleId: projectModule.id, enabled: nextEnabled }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.message || "Status modul gagal diperbarui.");
      }
      setModules((current) =>
        current.map((item) =>
          item.id === projectModule.id ? { ...item, enabled: nextEnabled } : item
        )
      );
      setMessage(nextEnabled ? projectModule.name + " berhasil diaktifkan." : projectModule.name + " berhasil dinonaktifkan.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Status modul gagal diperbarui.");
    } finally {
      setPendingId(null);
    }
  }

  return (
    <section className={styles.runtimePanel}>
      <div className={styles.runtimeHeading}>
        <div>
          <h2>Kontrol aktif/nonaktif modul</h2>
          <p>Modul hanya dapat dinonaktifkan setelah batas UI, API/server, kepemilikan data, dan seluruh tes wajib dinyatakan aman.</p>
        </div>
        <span>{modules.filter((item) => item.enabled).length} aktif</span>
      </div>
      {message ? <p className={styles.runtimeMessage} role="status">{message}</p> : null}
      <div className={styles.runtimeList}>
        {modules.map((projectModule) => (
          <div className={styles.runtimeItem} key={projectModule.id}>
            <div>
              <strong>{projectModule.name}</strong>
              <code>{projectModule.id}</code>
              {projectModule.enabled && !projectModule.canDisable && projectModule.lockReason ? (
                <small>{projectModule.lockReason}</small>
              ) : null}
            </div>
            <div className={styles.runtimeAction}>
              <span className={projectModule.enabled ? styles.runtimeOn : styles.runtimeOff}>
                {projectModule.enabled ? "Aktif" : "Nonaktif"}
              </span>
              <button
                type="button"
                disabled={pendingId !== null || (projectModule.enabled && !projectModule.canDisable)}
                onClick={() => void toggleModule(projectModule)}
                title={projectModule.enabled && !projectModule.canDisable ? projectModule.lockReason ?? "Belum aman dinonaktifkan" : undefined}
              >
                {pendingId === projectModule.id ? "Menyimpan..." : projectModule.enabled ? "Nonaktifkan" : "Aktifkan"}
              </button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
