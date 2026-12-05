"use client";

import { useState } from "react";
import styles from "./project-structure.module.css";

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

  async function toggleModule(module: RuntimeModule) {
    const nextEnabled = !module.enabled;
    if (module.enabled && !module.canDisable) return;

    setPendingId(module.id);
    setMessage("");
    try {
      const response = await fetch("/api/admin/project-modules", {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ moduleId: module.id, enabled: nextEnabled }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.message || "Status modul gagal diperbarui.");
      }
      setModules((current) =>
        current.map((item) =>
          item.id === module.id ? { ...item, enabled: nextEnabled } : item
        )
      );
      setMessage(nextEnabled ? module.name + " berhasil diaktifkan." : module.name + " berhasil dinonaktifkan.");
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
        {modules.map((module) => (
          <div className={styles.runtimeItem} key={module.id}>
            <div>
              <strong>{module.name}</strong>
              <code>{module.id}</code>
              {module.enabled && !module.canDisable && module.lockReason ? (
                <small>{module.lockReason}</small>
              ) : null}
            </div>
            <div className={styles.runtimeAction}>
              <span className={module.enabled ? styles.runtimeOn : styles.runtimeOff}>
                {module.enabled ? "Aktif" : "Nonaktif"}
              </span>
              <button
                type="button"
                disabled={pendingId !== null || (module.enabled && !module.canDisable)}
                onClick={() => void toggleModule(module)}
                title={module.enabled && !module.canDisable ? module.lockReason ?? "Belum aman dinonaktifkan" : undefined}
              >
                {pendingId === module.id ? "Menyimpan..." : module.enabled ? "Nonaktifkan" : "Aktifkan"}
              </button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
