"use client";

import { useEffect, useState } from "react";
import type { CSSProperties } from "react";

type Provider = {
  id: string; name: string; provider: string; baseUrl: string | null; model: string;
  isActive: boolean; priority: number; hasApiKey: boolean; updatedAt: string;
};
type Draft = { name: string; provider: string; baseUrl: string; model: string; apiKey: string; priority: number };
const blank: Draft = { name: "", provider: "GEMINI", baseUrl: "", model: "gemini-3.8-flash", apiKey: "", priority: 10 };
const providerNames: Record<string, string> = {
  GEMINI: "Google Gemini", OPENAI: "OpenAI", ANTHROPIC: "Anthropic Claude", OPENAI_COMPATIBLE: "OpenAI-compatible API",
};

export default function AdminAIProvidersPage() {
  const [providers, setProviders] = useState<Provider[]>([]);
  const [draft, setDraft] = useState<Draft>(blank);
  const [edits, setEdits] = useState<Record<string, Partial<Draft>>>({});
  const [encryptionReady, setEncryptionReady] = useState(false);
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  async function load() {
    const response = await fetch("/api/admin/ai-providers", { cache: "no-store" });
    const result = await response.json();
    if (!response.ok) throw new Error(result.message || "Konfigurasi gagal dimuat.");
    setProviders(result.providers || []);
    setEncryptionReady(Boolean(result.encryptionConfigured));
  }
  useEffect(() => { void load().catch(e => setError(e.message)); }, []);

  async function call(url: string, method: string, body?: unknown) {
    setBusy(url); setError(""); setNotice("");
    try {
      const response = await fetch(url, { method, headers: { "Content-Type": "application/json" },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || "Permintaan gagal.");
      setNotice(result.message || "Berhasil.");
      if (method !== "POST" || !url.endsWith("/test")) await load();
      return result;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Terjadi kesalahan.");
      return null;
    } finally { setBusy(""); }
  }

  async function createProvider() {
    const result = await call("/api/admin/ai-providers", "POST", draft);
    if (result?.success) setDraft(blank);
  }
  async function testDraft() {
    await call("/api/admin/ai-providers/test", "POST", draft);
  }
  function editValue(id: string, field: keyof Draft, value: string | number) {
    setEdits(prev => ({ ...prev, [id]: { ...prev[id], [field]: value } as Partial<Draft> }));
  }
  function current(p: Provider): Draft {
    return { name: p.name, provider: p.provider, baseUrl: p.baseUrl || "", model: p.model,
      apiKey: "", priority: p.priority, ...edits[p.id] };
  }
  async function save(p: Provider) {
    const value = current(p);
    await call("/api/admin/ai-providers", "PUT", { id: p.id, ...value });
    setEdits(prev => { const next = { ...prev }; delete next[p.id]; return next; });
  }
  async function toggle(p: Provider) {
    await call("/api/admin/ai-providers", "PUT", { id: p.id, isActive: !p.isActive });
  }
  async function remove(p: Provider) {
    if (!window.confirm("Hapus konfigurasi " + p.name + "?")) return;
    await call("/api/admin/ai-providers?id=" + encodeURIComponent(p.id), "DELETE");
  }
  async function testSaved(p: Provider) {
    await call("/api/admin/ai-providers/test", "POST", { id: p.id });
  }

  const inputStyle: CSSProperties = { width: "100%", minHeight: 42, padding: "9px 11px",
    border: "1px solid #d8e2dc", borderRadius: 8, background: "#fff", color: "#19372b", fontSize: 13 };
  const labelStyle: CSSProperties = { display: "grid", gap: 6, color: "#4d6255", fontSize: 12, fontWeight: 700 };

  return <div style={{ maxWidth: 1100, margin: "0 auto", color: "#19372b" }}>
    <header style={{ marginBottom: 22 }}>
      <span style={{ color: "#258052", fontSize: 10, fontWeight: 800, letterSpacing: 1.5 }}>PENGELOLAAN KECERDASAN BUATAN</span>
      <h1 style={{ margin: "7px 0", fontSize: 26 }}>Penyedia AI</h1>
      <p style={{ margin: 0, color: "#718078", fontSize: 13, lineHeight: 1.6 }}>Atur beberapa penyedia AI dan urutan pemakaiannya. Sistem mencoba penyedia aktif dari prioritas terkecil.</p>
    </header>

    {!encryptionReady && <div style={{ marginBottom: 16, padding: 14, borderRadius: 9, border: "1px solid #f0d7a6", background: "#fff9ed", color: "#815713", fontSize: 13 }}>
      <strong>Kunci enkripsi belum dikonfigurasi.</strong><br />Tambahkan AI_CREDENTIALS_ENCRYPTION_KEY (64 karakter hex) ke environment server sebelum menyimpan API Key.
    </div>}
    {notice && <div role="status" style={{ marginBottom: 14, padding: 12, borderRadius: 8, background: "#edf8f0", color: "#21633b", fontSize: 13 }}>{notice}</div>}
    {error && <div role="alert" style={{ marginBottom: 14, padding: 12, borderRadius: 8, background: "#fff1ef", color: "#a5362b", fontSize: 13, overflowWrap: "anywhere" }}>{error}</div>}

    <section style={{ padding: 20, border: "1px solid #e1e9e3", borderRadius: 13, background: "#fff", marginBottom: 22 }}>
      <h2 style={{ margin: "0 0 5px", fontSize: 17 }}>Tambah penyedia AI</h2>
      <p style={{ margin: "0 0 17px", color: "#718078", fontSize: 12 }}>API Key disimpan dalam bentuk terenkripsi dan tidak akan ditampilkan kembali.</p>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(210px,1fr))", gap: 13 }}>
        <label style={labelStyle}>Nama penyedia<input style={inputStyle} value={draft.name} onChange={e => setDraft({ ...draft, name: e.target.value })} placeholder="Contoh: Gemini Utama" /></label>
        <label style={labelStyle}>Jenis API<select style={inputStyle} value={draft.provider} onChange={e => setDraft({ ...draft, provider: e.target.value })}>
          <option value="GEMINI">Google Gemini</option><option value="OPENAI">OpenAI</option><option value="ANTHROPIC">Anthropic Claude</option><option value="OPENAI_COMPATIBLE">OpenAI-compatible API</option>
        </select></label>
        <label style={labelStyle}>Model ID<input style={inputStyle} value={draft.model} onChange={e => setDraft({ ...draft, model: e.target.value })} placeholder="ID model dari penyedia" /></label>
        <label style={labelStyle}>Prioritas<input style={inputStyle} type="number" value={draft.priority} onChange={e => setDraft({ ...draft, priority: Number(e.target.value) })} /></label>
        <label style={{ ...labelStyle, gridColumn: "1 / -1" }}>Base URL (opsional)<input style={inputStyle} value={draft.baseUrl} onChange={e => setDraft({ ...draft, baseUrl: e.target.value })} placeholder="https://api.example.com/v1" /></label>
        <label style={{ ...labelStyle, gridColumn: "1 / -1" }}>API Key<input style={inputStyle} type="password" autoComplete="new-password" value={draft.apiKey} onChange={e => setDraft({ ...draft, apiKey: e.target.value })} placeholder="Masukkan API Key" /></label>
      </div>
      <div style={{ display: "flex", gap: 9, flexWrap: "wrap", marginTop: 16 }}>
        <button type="button" disabled={!!busy || !encryptionReady} onClick={() => void createProvider()} style={primaryButton}>Simpan penyedia (nonaktif)</button>
        <button type="button" disabled={!!busy || !draft.apiKey || !draft.model} onClick={() => void testDraft()} style={secondaryButton}>{busy.endsWith("/test") ? "Menguji..." : "Tes koneksi sebelum simpan"}</button>
      </div>
    </section>

    <section>
      <div style={{ display: "flex", alignItems: "end", justifyContent: "space-between", gap: 10, marginBottom: 12 }}>
        <div><h2 style={{ margin: 0, fontSize: 18 }}>Daftar penyedia</h2><p style={{ margin: "4px 0 0", color: "#718078", fontSize: 12 }}>Urutan prioritas: angka lebih kecil dicoba lebih dahulu.</p></div>
        <span style={{ color: "#718078", fontSize: 12 }}>{providers.length} konfigurasi</span>
      </div>
      {!providers.length ? <div style={{ padding: 22, border: "1px dashed #cad8cf", borderRadius: 11, color: "#718078", textAlign: "center", fontSize: 13 }}>Belum ada penyedia tersimpan. Gemini dari GEMINI_API_KEY tetap dapat digunakan sebagai kompatibilitas sementara.</div> :
        <div style={{ display: "grid", gap: 12 }}>{providers.map(p => {
          const value = current(p);
          return <article key={p.id} style={{ padding: 17, border: "1px solid #e1e9e3", borderRadius: 12, background: "#fff" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: 13 }}>
              <div><strong style={{ fontSize: 14 }}>{p.name}</strong><div style={{ marginTop: 4, color: "#718078", fontSize: 11 }}>{providerNames[p.provider] || p.provider} · {p.hasApiKey ? "API Key tersimpan" : "API Key tidak tersedia"}</div></div>
              <span style={{ padding: "5px 9px", borderRadius: 20, background: p.isActive ? "#eaf7ee" : "#f1f3f2", color: p.isActive ? "#237143" : "#68766e", fontSize: 10, fontWeight: 800 }}>{p.isActive ? "AKTIF" : "NONAKTIF"}</span>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))", gap: 10 }}>
              <label style={labelStyle}>Nama<input style={inputStyle} value={value.name} onChange={e => editValue(p.id, "name", e.target.value)} /></label>
              <label style={labelStyle}>Model ID<input style={inputStyle} value={value.model} onChange={e => editValue(p.id, "model", e.target.value)} /></label>
              <label style={labelStyle}>Prioritas<input style={inputStyle} type="number" value={value.priority} onChange={e => editValue(p.id, "priority", Number(e.target.value))} /></label>
              <label style={{ ...labelStyle, gridColumn: "1 / -1" }}>Base URL<input style={inputStyle} value={value.baseUrl} onChange={e => editValue(p.id, "baseUrl", e.target.value)} placeholder="URL bawaan jika kosong" /></label>
              <label style={{ ...labelStyle, gridColumn: "1 / -1" }}>Ganti API Key (kosongkan untuk mempertahankan)<input style={inputStyle} type="password" autoComplete="new-password" value={value.apiKey} onChange={e => editValue(p.id, "apiKey", e.target.value)} placeholder="API Key baru (opsional)" /></label>
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 13 }}>
              <button type="button" disabled={!!busy} onClick={() => void save(p)} style={primaryButton}>Simpan perubahan</button>
              <button type="button" disabled={!!busy} onClick={() => void testSaved(p)} style={secondaryButton}>Tes koneksi</button>
              <button type="button" disabled={!!busy} onClick={() => void toggle(p)} style={secondaryButton}>{p.isActive ? "Nonaktifkan" : "Aktifkan"}</button>
              <button type="button" disabled={!!busy} onClick={() => void remove(p)} style={dangerButton}>Hapus</button>
            </div>
          </article>;
        })}</div>}
    </section>
    <p style={{ marginTop: 18, color: "#718078", fontSize: 11, lineHeight: 1.7 }}>Catatan: format API dan kemampuan JSON dapat berbeda antar model. Lakukan tes menggunakan model yang sama dengan yang akan dipakai pada analisis. Penyedia aktif dicoba berurutan; tahap yang berhasil tetap tersimpan dan tidak diulang.</p>
  </div>;
}

const primaryButton: CSSProperties = { minHeight: 39, padding: "9px 13px", border: "1px solid #2563eb", borderRadius: 8, background: "#2563eb", color: "#fff", fontSize: 12, fontWeight: 750, cursor: "pointer" };
const secondaryButton: CSSProperties = { minHeight: 39, padding: "9px 13px", border: "1px solid #d6e1d9", borderRadius: 8, background: "#fff", color: "#31473a", fontSize: 12, fontWeight: 700, cursor: "pointer" };
const dangerButton: CSSProperties = { minHeight: 39, padding: "9px 13px", border: "1px solid #f1d0cc", borderRadius: 8, background: "#fff5f4", color: "#a5362b", fontSize: 12, fontWeight: 700, cursor: "pointer" };
