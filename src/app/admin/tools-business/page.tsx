"use client";

import { useCallback, useEffect, useState } from "react";

type Feature = { key: string; name: string };
type Entitlement = { featureKey: string; featureName: string; sourceOrderId: string | null; grantedAt: string };
type Member = {
  id: string;
  name: string;
  email: string;
  memberStatus: string;
  referralCode: string;
  featureEntitlements: Entitlement[];
};

const GROUPS = [
  { title: "Bisnis Pemula", subtitle: "Perhitungan dasar usaha, pemasaran, dan peningkatan penjualan.", keys: ["tools-bisnis-hpp-bep", "tools-bisnis-arus-kas", "tools-bisnis-strategi-pemasaran", "tools-bisnis-strategi-penjualan"] },
  { title: "Bisnis Autopilot", subtitle: "Sistemasi operasional dan pengelolaan tim.", keys: ["tools-bisnis-template-sop", "tools-bisnis-dashboard-kpi", "tools-bisnis-kontrak-nda"] },
  { title: "Ekspansi Usaha", subtitle: "Kemitraan, cabang, dan pendanaan.", keys: ["tools-bisnis-pitch-deck", "tools-bisnis-proyeksi-keuangan", "tools-bisnis-mou-franchise"] },
  { title: "Skala Menengah & Korporasi", subtitle: "Penguatan risiko, struktur modal, organisasi, dan pelaporan keuangan.", keys: ["tools-bisnis-manajemen-risiko", "tools-bisnis-struktur-modal", "tools-bisnis-restrukturisasi-organisasi", "tools-bisnis-laporan-psak"] },
  { title: "Corporate to IPO", subtitle: "Tata kelola, kepatuhan, dan valuasi perusahaan.", keys: ["tools-bisnis-ipo-readiness", "tools-bisnis-valuasi-dcf", "tools-bisnis-gcg"] },
];
const MAIN_TOOLS = ["tools-bisnis-lokasi-bisnis"];

export default function AdminToolsBusinessPage() {
  const [members, setMembers] = useState<Member[]>([]);
  const [features, setFeatures] = useState<Feature[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      if (search) params.set("search", search);
      const response = await fetch("/api/admin/tools-business?" + params.toString(), { cache: "no-store", credentials: "same-origin" });
      const result = await response.json();
      if (!response.ok || !result.success) {
        if (response.status === 401 || response.status === 403) {
          window.location.replace("/admin/login");
          return;
        }
        throw new Error(result.message || "Data anggota gagal dimuat.");
      }
      setMembers(result.data || []);
      setFeatures(result.features || []);
      setSelectedId((current) => current && (result.data || []).some((item: Member) => item.id === current) ? current : (result.data?.[0]?.id || ""));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan saat memuat data.");
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => { void load(); }, [load]);

  const selected = members.find((member) => member.id === selectedId) || null;
  const hasAccess = (key: string) => Boolean(selected?.featureEntitlements.some((item) => item.featureKey === key));

  async function changeAccess(feature: Feature, action: "GRANT" | "REVOKE") {
    if (!selected) return;
    const label = action === "GRANT" ? "memberikan" : "mencabut";
    if (!window.confirm("Yakin " + label + " akses " + feature.name + " untuk " + selected.name + "?")) return;
    setBusyKey(feature.key);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/admin/tools-business", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ userId: selected.id, featureKey: feature.key, action }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || "Perubahan akses gagal.");
      setNotice(result.message || "Hak akses berhasil diperbarui.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Perubahan akses gagal.");
    } finally {
      setBusyKey("");
    }
  }

  const featureByKey = (key: string) => features.find((feature) => feature.key === key);
  const activeCount = selected?.featureEntitlements.filter((item) => item.featureKey.startsWith("tools-bisnis-")).length || 0;

  return (
    <div className="tools-access-page">
      <section className="tools-access-hero">
        <div className="tools-access-heading">
          <div>
            <div className="tools-access-eyebrow">ADMINISTRATOR / MANAJEMEN ANGGOTA</div>
            <h1>Hak Akses Tools Bisnis</h1>
            <p>Kelola akses 18 aplikasi Tools Bisnis untuk setiap anggota IdeBisnisPro. AI Lokasi Bisnis Generator dikelola terpisah sebagai Tool Bisnis Utama.</p>
          </div>
          <button type="button" className="tools-access-refresh" onClick={() => void load()} disabled={loading}>
            <span aria-hidden="true">↻</span> {loading ? "Memuat..." : "Muat Ulang"}
          </button>
        </div>

        <div className="tools-access-search">
          <label className="tools-access-search-field">
            <span aria-hidden="true">⌕</span>
            <input
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              onKeyDown={(event) => { if (event.key === "Enter") setSearch(searchInput.trim()); }}
              placeholder="Cari nama, email, atau kode referral anggota..."
              aria-label="Cari anggota"
            />
          </label>
          <button type="button" onClick={() => setSearch(searchInput.trim())}>Cari Anggota</button>
        </div>

        {error && <div className="tools-access-alert is-error" role="alert">{error}</div>}
        {notice && <div className="tools-access-alert is-success" role="status">{notice}</div>}
      </section>

      <section className="tools-access-member">
        <div className="tools-access-section-heading">
          <div>
            <h2>Pilih Anggota</h2>
            <p>Tentukan akun yang ingin diberikan atau dicabut hak aksesnya.</p>
          </div>
          <span className="tools-access-member-count">{members.length} anggota ditemukan</span>
        </div>
        <select value={selectedId} onChange={(event) => setSelectedId(event.target.value)} disabled={loading || members.length === 0}>
          {members.length === 0 && <option value="">Tidak ada anggota ditemukan</option>}
          {members.map((member) => <option key={member.id} value={member.id}>{member.name} — {member.email}</option>)}
        </select>

        {selected && (
          <div className="tools-access-member-summary">
            <div className="tools-access-avatar">{(selected.name || "A").trim().charAt(0).toUpperCase()}</div>
            <div className="tools-access-member-identity">
              <strong>{selected.name}</strong>
              <span>{selected.email}</span>
            </div>
            <span className={"tools-access-status " + (selected.memberStatus === "AKTIF" ? "is-active" : "is-free")}>
              {selected.memberStatus === "AKTIF" ? "Active Member" : "Free Member"}
            </span>
            <div className="tools-access-member-meta">
              <span>Kode referral <strong>{selected.referralCode || "-"}</strong></span>
              <span>Akses Tools Bisnis <strong>{activeCount} / 18</strong></span>
            </div>
          </div>
        )}
      </section>

      {loading ? (
        <div className="tools-access-empty">Memuat data anggota dan hak akses...</div>
      ) : !selected ? (
        <div className="tools-access-empty">Tidak ada anggota yang cocok. Coba kata pencarian lain.</div>
      ) : (
        <div className="tools-access-groups">
          {GROUPS.map((group, index) => {
            const groupActive = group.keys.filter((key) => hasAccess(key)).length;
            return (
              <section className="tools-access-group" key={group.title}>
                <div className="tools-access-group-heading">
                  <div className="tools-access-group-number">0{index + 1}</div>
                  <div className="tools-access-group-title">
                    <h2>{group.title}</h2>
                    <p>{group.subtitle}</p>
                  </div>
                  <span className="tools-access-group-progress">{groupActive} dari {group.keys.length} aktif</span>
                </div>
                <div className="tools-access-tool-list">
                  {group.keys.map((key) => {
                    const feature = featureByKey(key);
                    if (!feature) return null;
                    const active = hasAccess(key);
                    const busy = busyKey === key;
                    return (
                      <div className="tools-access-tool" key={key}>
                        <div className={"tools-access-tool-icon " + (active ? "is-active" : "")}>{active ? "✓" : "▣"}</div>
                        <div className="tools-access-tool-info">
                          <strong>{feature.name}</strong>
                          <span className={active ? "is-granted" : ""}>{active ? "Hak akses tersedia untuk anggota ini" : "Tool terkunci · belum ada hak akses"}</span>
                        </div>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void changeAccess(feature, active ? "REVOKE" : "GRANT")}
                          className={"tools-access-action " + (active ? "is-revoke" : "is-grant")}
                        >
                          {busy ? "Memproses..." : active ? "Cabut Akses" : "Berikan Akses"}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
          <section className="tools-access-group">
            <div className="tools-access-group-heading">
              <div className="tools-access-group-number">06</div>
              <div className="tools-access-group-title">
                <h2>Tool Bisnis Utama</h2>
                <p>Tool strategis yang ditampilkan di luar kelompok tahap perkembangan bisnis.</p>
              </div>
              <span className="tools-access-group-progress">{MAIN_TOOLS.filter((key) => hasAccess(key)).length} dari {MAIN_TOOLS.length} aktif</span>
            </div>
            <div className="tools-access-tool-list">
              {MAIN_TOOLS.map((key) => {
                const feature = featureByKey(key);
                if (!feature) return null;
                const active = hasAccess(key);
                const busy = busyKey === key;
                return (
                  <div className="tools-access-tool" key={key}>
                    <div className={"tools-access-tool-icon " + (active ? "is-active" : "")}>{active ? "✓" : "▣"}</div>
                    <div className="tools-access-tool-info">
                      <strong>{feature.name}</strong>
                      <span className={active ? "is-granted" : ""}>{active ? "Hak akses tersedia untuk anggota ini" : "Tool terkunci · belum ada hak akses"}</span>
                    </div>
                    <button type="button" disabled={busy} onClick={() => void changeAccess(feature, active ? "REVOKE" : "GRANT")} className={"tools-access-action " + (active ? "is-revoke" : "is-grant")}>
                      {busy ? "Memproses..." : active ? "Cabut Akses" : "Berikan Akses"}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      <div className="tools-access-note">
        <strong>Informasi hak akses</strong>
        <p>Hak akses dapat diberikan secara manual dari halaman ini atau otomatis sebagai bonus produk paket setelah pembayaran berstatus PAID. Pencabutan manual mengubah hak akses anggota sesuai mekanisme entitlement yang berlaku.</p>
      </div>
      <style jsx global>{`
.tools-access-page,
.tools-access-page * { box-sizing: border-box; }

.tools-access-page {
  width: 100%;
  max-width: 1320px;
  margin: 0 auto;
  color: #19372b;
  display: grid;
  gap: 20px;
  min-width: 0;
}

.tools-access-hero,
.tools-access-member,
.tools-access-group,
.tools-access-note,
.tools-access-empty {
  min-width: 0;
  border: 1px solid #e2eae4;
  border-radius: 16px;
  background: #fff;
  box-shadow: 0 5px 18px rgba(25, 55, 43, .035);
}

.tools-access-hero { padding: 24px; }
.tools-access-heading {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 18px;
}
.tools-access-eyebrow {
  color: #718078;
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 1.3px;
}
.tools-access-heading h1 {
  margin: 8px 0 5px;
  color: #19372b;
  font-size: clamp(21px, 2vw, 27px);
  line-height: 1.25;
  font-weight: 850;
  letter-spacing: -.5px;
}
.tools-access-heading p,
.tools-access-section-heading p {
  margin: 0;
  color: #718078;
  font-size: 13px;
  line-height: 1.6;
}
.tools-access-refresh {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 41px;
  padding: 9px 14px;
  border: 1px solid #d7e2da;
  border-radius: 9px;
  background: #fff;
  color: #294b3a;
  font-size: 12px;
  font-weight: 750;
  white-space: nowrap;
  cursor: pointer;
}
.tools-access-refresh:hover { background: #f5f9f6; }
.tools-access-refresh:disabled { opacity: .6; cursor: wait; }
.tools-access-refresh span { font-size: 18px; line-height: 1; }

.tools-access-search {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 10px;
  margin-top: 21px;
}
.tools-access-search-field {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  min-height: 45px;
  padding: 0 13px;
  border: 1px solid #dce6df;
  border-radius: 10px;
  background: #fbfdfb;
}
.tools-access-search-field > span { color: #809087; font-size: 22px; line-height: 1; }
.tools-access-search-field input {
  width: 100%;
  min-width: 0;
  border: 0;
  outline: 0;
  background: transparent;
  color: #19372b;
  font: inherit;
  font-size: 13px;
}
.tools-access-search-field input::placeholder { color: #9aa79f; }
.tools-access-search > button {
  min-height: 45px;
  padding: 0 20px;
  border: 0;
  border-radius: 10px;
  background: #176b4b;
  color: #fff;
  font-size: 12px;
  font-weight: 800;
  cursor: pointer;
}
.tools-access-search > button:hover { background: #10583d; }

.tools-access-alert {
  margin-top: 14px;
  padding: 12px 14px;
  border-radius: 9px;
  font-size: 12px;
  line-height: 1.6;
}
.tools-access-alert.is-error { background: #fff0f0; color: #a52323; border: 1px solid #f5d1d1; }
.tools-access-alert.is-success { background: #eaf8ef; color: #176b43; border: 1px solid #cdebd7; }

.tools-access-member { padding: 21px 24px; }
.tools-access-section-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 13px;
}
.tools-access-section-heading h2 {
  margin: 0 0 4px;
  color: #19372b;
  font-size: 15px;
  font-weight: 850;
}
.tools-access-member-count {
  padding: 6px 9px;
  border-radius: 30px;
  background: #f1f6f2;
  color: #607469;
  font-size: 10px;
  font-weight: 750;
  white-space: nowrap;
}
.tools-access-member select {
  width: 100%;
  min-height: 45px;
  padding: 0 13px;
  border: 1px solid #d7e2da;
  border-radius: 9px;
  outline: none;
  background: #fff;
  color: #294b3a;
  font: inherit;
  font-size: 13px;
}
.tools-access-member select:focus,
.tools-access-search-field:focus-within { border-color: #3c9a70; box-shadow: 0 0 0 3px rgba(60,154,112,.1); }
.tools-access-member-summary {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 11px;
  margin-top: 15px;
  padding: 13px;
  border: 1px solid #e6eee8;
  border-radius: 12px;
  background: #f9fcfa;
}
.tools-access-avatar {
  display: grid;
  flex: 0 0 39px;
  width: 39px;
  height: 39px;
  place-items: center;
  border-radius: 11px;
  background: #e0f1e7;
  color: #176b4b;
  font-size: 16px;
  font-weight: 850;
}
.tools-access-member-identity { display: grid; gap: 3px; min-width: 150px; flex: 1; }
.tools-access-member-identity strong { color: #19372b; font-size: 13px; }
.tools-access-member-identity span { color: #718078; font-size: 11px; overflow-wrap: anywhere; }
.tools-access-status {
  padding: 6px 9px;
  border-radius: 30px;
  font-size: 10px;
  font-weight: 800;
}
.tools-access-status.is-active { background: #e5f6ec; color: #176b43; }
.tools-access-status.is-free { background: #eef1ef; color: #66736b; }
.tools-access-member-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 18px;
  width: 100%;
  padding: 9px 0 0 50px;
  border-top: 1px solid #e6eee8;
  color: #718078;
  font-size: 11px;
}
.tools-access-member-meta strong { margin-left: 4px; color: #294b3a; }

.tools-access-groups { display: grid; gap: 17px; }
.tools-access-group { overflow: hidden; }
.tools-access-group-heading {
  display: flex;
  align-items: center;
  gap: 13px;
  padding: 17px 21px;
  border-bottom: 1px solid #eaf0eb;
  background: linear-gradient(90deg, #f5faf6, #fff);
}
.tools-access-group-number {
  display: grid;
  flex: 0 0 38px;
  width: 38px;
  height: 38px;
  place-items: center;
  border-radius: 11px;
  background: #e3f1e8;
  color: #176b4b;
  font-size: 12px;
  font-weight: 900;
}
.tools-access-group-title { flex: 1; min-width: 0; }
.tools-access-group-title h2 { margin: 0 0 3px; color: #19372b; font-size: 14px; font-weight: 850; }
.tools-access-group-title p { margin: 0; color: #718078; font-size: 11px; line-height: 1.5; }
.tools-access-group-progress {
  padding: 6px 9px;
  border: 1px solid #dce9df;
  border-radius: 30px;
  background: #fff;
  color: #587365;
  font-size: 10px;
  font-weight: 750;
  white-space: nowrap;
}
.tools-access-tool-list { padding: 5px 20px; }
.tools-access-tool {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
  padding: 14px 0;
  border-bottom: 1px solid #edf2ee;
}
.tools-access-tool:last-child { border-bottom: 0; }
.tools-access-tool-icon {
  display: grid;
  flex: 0 0 34px;
  width: 34px;
  height: 34px;
  place-items: center;
  border-radius: 10px;
  background: #f0f3f1;
  color: #78867d;
  font-size: 15px;
  font-weight: 900;
}
.tools-access-tool-icon.is-active { background: #e3f5e9; color: #16804d; }
.tools-access-tool-info { display: grid; flex: 1; min-width: 0; gap: 4px; }
.tools-access-tool-info strong { color: #294438; font-size: 12px; line-height: 1.5; }
.tools-access-tool-info span { color: #87948c; font-size: 10px; }
.tools-access-tool-info span.is-granted { color: #16804d; font-weight: 700; }
.tools-access-action {
  flex: 0 0 auto;
  min-width: 112px;
  min-height: 36px;
  padding: 8px 11px;
  border: 0;
  border-radius: 8px;
  color: #fff;
  font-size: 10px;
  font-weight: 850;
  cursor: pointer;
}
.tools-access-action.is-grant { background: #176b4b; }
.tools-access-action.is-grant:hover { background: #10583d; }
.tools-access-action.is-revoke { background: #fff0f0; color: #ad3434; border: 1px solid #f3d0d0; }
.tools-access-action.is-revoke:hover { background: #ffe4e4; }
.tools-access-action:disabled { opacity: .55; cursor: wait; }

.tools-access-empty {
  padding: 35px 18px;
  color: #718078;
  text-align: center;
  font-size: 13px;
}
.tools-access-note {
  padding: 15px 18px;
  background: #f8fbf9;
  box-shadow: none;
}
.tools-access-note strong { display: block; margin-bottom: 5px; color: #456454; font-size: 11px; }
.tools-access-note p { margin: 0; color: #718078; font-size: 11px; line-height: 1.7; }

@media (max-width: 680px) {
  .tools-access-page { gap: 14px; }
  .tools-access-hero { padding: 17px; }
  .tools-access-heading { align-items: flex-start; }
  .tools-access-heading h1 { font-size: 21px; }
  .tools-access-heading p { font-size: 12px; }
  .tools-access-refresh { min-height: 36px; padding: 7px 10px; font-size: 10px; }
  .tools-access-search { grid-template-columns: 1fr; gap: 8px; margin-top: 16px; }
  .tools-access-search > button { min-height: 41px; }
  .tools-access-member { padding: 17px; }
  .tools-access-member-count { font-size: 9px; }
  .tools-access-group-heading { gap: 10px; padding: 14px; }
  .tools-access-group-number { flex-basis: 33px; width: 33px; height: 33px; }
  .tools-access-group-title h2 { font-size: 13px; }
  .tools-access-group-title p { font-size: 10px; }
  .tools-access-group-progress { padding: 5px 7px; font-size: 9px; }
  .tools-access-tool-list { padding: 3px 13px; }
  .tools-access-tool { align-items: flex-start; flex-wrap: wrap; gap: 9px; padding: 12px 0; }
  .tools-access-tool-icon { flex-basis: 30px; width: 30px; height: 30px; }
  .tools-access-tool-info { padding-top: 1px; }
  .tools-access-tool-info strong { font-size: 11px; }
  .tools-access-tool-info span { font-size: 9px; line-height: 1.5; }
  .tools-access-action { width: calc(100% - 39px); margin-left: 39px; min-height: 34px; }
}
@media (max-width: 420px) {
  .tools-access-heading { flex-direction: column; }
  .tools-access-refresh { align-self: flex-start; }
  .tools-access-section-heading { align-items: flex-start; flex-direction: column; }
  .tools-access-member-meta { padding-left: 0; }
  .tools-access-status { margin-left: auto; }
}

      `}</style>
    </div>
  );
}
