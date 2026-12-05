"use client";

import { useEffect, useState } from "react";

type Usage = { userId: string; name: string; email: string; usedCount: number };

export default function AdminLocationToolPage() {
  const [enabled, setEnabled] = useState(false);
  const [quota, setQuota] = useState(5);
  const [period, setPeriod] = useState("");
  const [summary, setSummary] = useState({ totalUses: 0, membersUsed: 0 });
  const [usage, setUsage] = useState<Usage[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function load() {
    setLoading(true); setError("");
    try {
      const response = await fetch("/api/admin/tools-business/lokasi-bisnis", { cache: "no-store", credentials: "same-origin" });
      const data = await response.json();
      if (!response.ok || !data.success) {
        if (response.status === 401 || response.status === 403) { window.location.replace("/admin/login"); return; }
        throw new Error(data.message || "Data gagal dimuat.");
      }
      setEnabled(data.settings.isEnabled); setQuota(data.settings.monthlyQuota);
      setPeriod(data.periodKey); setSummary(data.summary); setUsage(data.usage || []);
    } catch (err) { setError(err instanceof Error ? err.message : "Data gagal dimuat."); }
    finally { setLoading(false); }
  }

  useEffect(() => { void load(); }, []);

  async function save() {
    setSaving(true); setMessage(""); setError("");
    try {
      const response = await fetch("/api/admin/tools-business/lokasi-bisnis", {
        method: "PUT", headers: { "Content-Type": "application/json" }, credentials: "same-origin",
        body: JSON.stringify({ isEnabled: enabled, monthlyQuota: quota }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.message || "Pengaturan gagal disimpan.");
      setMessage(data.message || "Pengaturan berhasil disimpan.");
      await load();
    } catch (err) { setError(err instanceof Error ? err.message : "Pengaturan gagal disimpan."); }
    finally { setSaving(false); }
  }

  return <div style={{ maxWidth: 1100, margin: "0 auto", padding: "8px 0 40px", color: "#172033" }}>
    <section style={{ background: "white", border: "1px solid #e5eaf2", borderRadius: 16, padding: 24 }}>
      <div style={{ color: "#64748b", fontSize: 11, fontWeight: 800, letterSpacing: 1.5 }}>PENGATURAN TOOL GRATIS</div>
      <h1 style={{ fontSize: 26, margin: "8px 0" }}>AI Lokasi Bisnis Generator</h1>
      <p style={{ color: "#64748b", lineHeight: 1.6 }}>Aktifkan tool dan tentukan batas penggunaan setiap anggota per bulan. Tool ini tidak menggunakan poin AI.</p>
      {error && <p role="alert" style={{ background: "#fff1f2", color: "#be123c", padding: 12, borderRadius: 9 }}>{error}</p>}
      {message && <p role="status" style={{ background: "#ecfdf5", color: "#047857", padding: 12, borderRadius: 9 }}>{message}</p>}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))", gap: 18, marginTop: 20 }}>
        <label style={{ display: "grid", gap: 8, fontWeight: 700, fontSize: 13 }}>Status layanan
          <select value={enabled ? "on" : "off"} onChange={e => setEnabled(e.target.value === "on")} style={{ padding: 12, border: "1px solid #cbd5e1", borderRadius: 9 }}>
            <option value="off">Nonaktif</option><option value="on">Aktif</option>
          </select>
        </label>
        <label style={{ display: "grid", gap: 8, fontWeight: 700, fontSize: 13 }}>Kuota per anggota / bulan
          <input type="number" min={1} max={1000} value={quota} onChange={e => setQuota(Number(e.target.value))} style={{ padding: 12, border: "1px solid #cbd5e1", borderRadius: 9 }} />
        </label>
      </div>
      <button type="button" onClick={() => void save()} disabled={saving || loading} style={{ marginTop: 20, padding: "12px 20px", border: 0, borderRadius: 9, background: "#2563eb", color: "white", fontWeight: 800, cursor: "pointer" }}>{saving ? "Menyimpan..." : "Simpan Pengaturan"}</button>
    </section>
    <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))", gap: 14, marginTop: 18 }}>
      <div style={{ background: "white", border: "1px solid #e5eaf2", borderRadius: 14, padding: 18 }}><small style={{ color: "#64748b" }}>Total analisis · {period}</small><h2 style={{ fontSize: 28, margin: "8px 0 0" }}>{summary.totalUses}</h2></div>
      <div style={{ background: "white", border: "1px solid #e5eaf2", borderRadius: 14, padding: 18 }}><small style={{ color: "#64748b" }}>Anggota menggunakan tool</small><h2 style={{ fontSize: 28, margin: "8px 0 0" }}>{summary.membersUsed}</h2></div>
    </section>
    <section style={{ background: "white", border: "1px solid #e5eaf2", borderRadius: 14, padding: 20, marginTop: 18 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}><h2 style={{ fontSize: 18, margin: 0 }}>Rekap penggunaan anggota</h2><button onClick={() => void load()} disabled={loading} style={{ border: "1px solid #cbd5e1", borderRadius: 8, padding: "8px 12px", background: "white" }}>Muat Ulang</button></div>
      {loading ? <p>Memuat data...</p> : usage.length === 0 ? <p style={{ color: "#64748b" }}>Belum ada penggunaan pada periode ini.</p> : <div style={{ overflowX: "auto", marginTop: 14 }}><table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left", fontSize: 13 }}><thead><tr><th style={{ padding: 10, borderBottom: "1px solid #e5eaf2" }}>Anggota</th><th style={{ padding: 10, borderBottom: "1px solid #e5eaf2" }}>Email</th><th style={{ padding: 10, borderBottom: "1px solid #e5eaf2" }}>Terpakai</th></tr></thead><tbody>{usage.map(row => <tr key={row.userId}><td style={{ padding: 10, borderBottom: "1px solid #eef2f7" }}>{row.name}</td><td style={{ padding: 10, borderBottom: "1px solid #eef2f7" }}>{row.email}</td><td style={{ padding: 10, borderBottom: "1px solid #eef2f7", fontWeight: 800 }}>{row.usedCount} / {quota}</td></tr>)}</tbody></table></div>}
    </section>
  </div>;
}
