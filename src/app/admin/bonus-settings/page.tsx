"use client";

import { useCallback, useEffect, useState } from "react";
import type { BonusSettings } from "@/lib/bonus-settings";
import "./bonus-settings.css";

const CATEGORY_LABELS: Record<string, string> = {
  UMUM: "General",
  LEVEL_1_PEMULA: "Business Beginner",
  LEVEL_2_AUTOPILOT: "Business Autopilot",
  LEVEL_3_EKSPANSI: "Business Expansion",
  LEVEL_4_CORPORATE: "Business Corporate",
  PACKAGE_PROMO_1: "Paket Promo 1",
  PACKAGE_PROMO_2: "Paket Promo 2",
  PACKAGE_PROMO_3: "Paket Promo 3",
};

const PACKAGE_LABELS: Record<string, string> = {
  PREMIUM: "Premium",
  ADVANCE: "Advance",
  ULTIMATE: "Ultimate",
};

export default function AdminBonusSettingsPage() {
  const [settings, setSettings] = useState<BonusSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/admin/bonus-settings", {
        credentials: "same-origin",
        cache: "no-store",
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        if (response.status === 401 || response.status === 403) {
          window.location.replace("/admin/login");
          return;
        }
        throw new Error(result.message || "Gagal memuat pengaturan.");
      }
      setSettings(result.data.settings);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat pengaturan.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  function setNumber(path: string, value: string) {
    if (!settings) return;
    const parsed = value === "" ? 0 : Number(value);
    if (!Number.isFinite(parsed) || parsed < 0) return;

    setSettings((current) => {
      if (!current) return current;
      const next = structuredClone(current) as BonusSettings;
      const keys = path.split(".");
      let target: Record<string, unknown> = next as unknown as Record<string, unknown>;
      for (const key of keys.slice(0, -1)) {
        target = target[key] as Record<string, unknown>;
      }
      target[keys[keys.length - 1]] = parsed;
      return next;
    });
  }


  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!settings) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/admin/bonus-settings", {
        method: "PUT",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ settings }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.message || "Pengaturan gagal disimpan.");
      }
      setNotice("Pengaturan bonus berhasil disimpan.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Pengaturan gagal disimpan.");
    } finally {
      setSaving(false);
    }
  }

  const inputClass = "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100";
  const cardClass = "rounded-2xl border border-slate-200 bg-white p-4 shadow-sm";
  const labelClass = "mb-1 block text-sm font-medium text-slate-700";
  const field = (label: string, value: number, path: string, suffix = "%") => (
    <label className="block" key={path}>
      <span className={labelClass}>{label}</span>
      <div className="relative">
        <input className={inputClass} type="number" min="0" max={suffix === "%" ? 100 : undefined} step={suffix === "Rp" ? "1" : "0.01"} value={value} onChange={(event) => setNumber(path, event.target.value)} />
        <span className="pointer-events-none absolute right-3 top-2 text-xs text-slate-500">{suffix}</span>
      </div>
    </label>
  );

  if (loading) return <div className="p-6 text-sm text-slate-500">Memuat pengaturan bonus...</div>;
  if (!settings) return <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error || "Pengaturan belum dapat dimuat."}<button className="ml-3 font-semibold underline" onClick={() => void load()}>Coba lagi</button></div>;

  return (
    <div className="bonus-settings-page mx-auto w-full max-w-6xl space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Pengaturan Bonus</h1>
          <p className="mt-1 text-sm text-slate-500">Pusat pengaturan bonus retail, referral agen, margin, dan insentif.</p>
        </div>
        <button type="button" onClick={() => void load()} disabled={saving} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">Muat ulang</button>
      </div>

      {error && <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      {notice && <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">{notice}</div>}

      <form onSubmit={save} className="space-y-5">
        <section className={cardClass}>
          <h2 className="text-base font-bold text-slate-900">Mode Sistem Bisnis</h2>
          <p className="mt-1 text-sm text-slate-500">Mode 1 menjalankan retail murni tanpa program agen dan pool tahunan. Mode 4 mengaktifkan direct selling, program agen, dan insentif tahunan. Perubahan tidak mengubah komisi historis.</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {(["LEVEL_1", "LEVEL_4"] as const).map((mode) => (
              <label key={mode} className={`flex cursor-pointer items-center gap-3 rounded-xl border p-4 ${settings.activeReferralMode === mode ? "border-blue-500 bg-blue-50" : "border-slate-200"}`}>
                <input type="radio" name="referralMode" checked={settings.activeReferralMode === mode} onChange={() => setSettings((current) => current ? { ...current, activeReferralMode: mode } : current)} />
                <span><strong className="block text-sm text-slate-900">{mode === "LEVEL_1" ? "Mode 1 · Retail Murni" : "Mode 4 · Direct Selling"}</strong><small className="text-slate-500">{mode === "LEVEL_1" ? "Komisi retail 1 level dan bonus pribadi bulanan" : "Referral retail 4 level dan program agen aktif"}</small></span>
              </label>
            ))}
          </div>
        </section>

        {settings.activeReferralMode === "LEVEL_1" && (
          <section className={cardClass}>
            <h2 className="text-base font-bold text-slate-900">Komisi Referral Retail Ebook</h2>
            <p className="mt-1 text-sm text-slate-500">Tarif Active mengikuti kategori ebook yang dibeli pelanggan. Free mendapat 5% untuk semua kategori.</p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {field("Free Member", settings.retail.freeRate, "retail.freeRate")}
              {Object.entries(CATEGORY_LABELS).map(([key, label]) => field(`Active · ${label}`, settings.retail.activeCategoryRates[key] ?? 0, `retail.activeCategoryRates.${key}`))}
            </div>
          </section>
        )}

        {settings.activeReferralMode === "LEVEL_4" && (
          <section className={cardClass}>
            <h2 className="text-base font-bold text-slate-900">Tarif Referral Retail · Mode 4 Level</h2>
            <p className="mt-1 text-sm text-slate-500">Tarif komisi retail empat tingkat: Karip 10%, Sahabat 5%, Saudara 3%, Teman 2%.</p>
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {settings.retail.levelRates.map((rate, index) => (
                <label className="block" key={index}>
                  <span className={labelClass}>{["Karip", "Sahabat", "Saudara", "Teman"][index]}</span>
                  <input className={inputClass} type="number" min="0" max="100" step="0.01" value={rate} onChange={(event) => setNumber(`retail.levelRates.${index}`, event.target.value)} />
                </label>
              ))}
            </div>
          </section>
        )}

        {settings.activeReferralMode === "LEVEL_1" && (
          <section className={cardClass}>
            <h2 className="text-base font-bold text-slate-900">Bonus Pribadi Bulanan · Mode 1</h2>
            <p className="mt-1 text-sm text-slate-500">Dihitung dari omzet pribadi penjual per bulan. Persentase tertinggi yang tercapai berlaku untuk seluruh omzet bulan tersebut, bukan bertingkat.</p>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              {settings.monthlyPersonalBonus.thresholds.map((item, index) => (
                <div className="rounded-xl border border-slate-200 p-3" key={index}>
                  <h3 className="mb-3 text-sm font-semibold text-slate-800">Ambang {index + 1}</h3>
                  {field("Minimal omzet (Rp)", item.minimumTurnover, "monthlyPersonalBonus.thresholds." + index + ".minimumTurnover", "Rp")}
                  <div className="mt-3">{field("Bonus", item.rate, "monthlyPersonalBonus.thresholds." + index + ".rate")}</div>
                </div>
              ))}
            </div>
          </section>
        )}

        {settings.activeReferralMode === "LEVEL_4" && (
          <section className={cardClass}>
            <h2 className="text-base font-bold text-slate-900">Mode Referral Paket Agen</h2>
            <p className="mt-1 text-sm text-slate-500">Mode referral agen diatur terpisah dari retail.</p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {(["LEVEL_1", "LEVEL_4"] as const).map((mode) => (
                <label key={mode} className={"flex cursor-pointer items-center gap-3 rounded-xl border p-4 " + (settings.agentReferralMode === mode ? "border-blue-500 bg-blue-50" : "border-slate-200")}>
                  <input type="radio" name="agentReferralMode" checked={settings.agentReferralMode === mode} onChange={() => setSettings((current) => current ? { ...current, agentReferralMode: mode } : current)} />
                  <span><strong className="block text-sm text-slate-900">{mode === "LEVEL_1" ? "1 Level · 30%" : "4 Level · 10%, 5%, 3%, 2%"}</strong><small className="text-slate-500">Untuk pembelian paket agen</small></span>
                </label>
              ))}
            </div>
          </section>
        )}

        {settings.activeReferralMode === "LEVEL_4" && (
        <section className={cardClass}>
          <h2 className="text-base font-bold text-slate-900">Bonus Referral Paket Agen</h2>
          <p className="mt-1 text-sm text-slate-500">Setiap paket mempunyai pengaturan sendiri. Default 1 Level 30%; default 4 Level 10%, 5%, 3%, 2%.</p>
          <div className="mt-4 space-y-4">
            {Object.entries(PACKAGE_LABELS).map(([key, label]) => {
              const packageRate = settings.agentReferral.packageRates[key];
              return (
                <div className="rounded-xl border border-slate-200 p-3" key={key}>
                  <h3 className="text-sm font-semibold text-slate-800">{label}</h3>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    {field("Bonus referral · mode 1 Level", packageRate.level1Rate, `agentReferral.packageRates.${key}.level1Rate`)}
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {packageRate.levelRates.map((rate, index) => (
                      <label className="block" key={index}>
                        <span className={labelClass}>Mode 4 Level · Level {index + 1}</span>
                        <input className={inputClass} type="number" min="0" max="100" step="0.01" value={rate} onChange={(event) => setNumber(`agentReferral.packageRates.${key}.levelRates.${index}`, event.target.value)} />
                      </label>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
        )}

        {settings.activeReferralMode === "LEVEL_4" && (
        <>
        <section className={cardClass}>
          <h2 className="text-base font-bold text-slate-900">Margin Penjualan Agen</h2>
          <p className="mt-1 text-sm text-slate-500">Persentase default margin untuk setiap paket agen.</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {Object.entries(PACKAGE_LABELS).map(([key, label]) => field(label, settings.agentMarginRates[key] ?? 0, `agentMarginRates.${key}`))}
          </div>
        </section>

        <section className={cardClass}>
          <h2 className="text-base font-bold text-slate-900">Insentif Tahunan</h2>
          <p className="mt-1 text-sm text-slate-500">Pengaturan alokasi pool laba bersih dan bobot saham paket agen.</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {field("Persentase pool laba bersih", settings.annualIncentive.poolPercent, "annualIncentive.poolPercent")}
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {Object.entries(PACKAGE_LABELS).map(([key, label]) => field(`Bobot saham · ${label}`, settings.annualIncentive.packageShares[key] ?? 0, `annualIncentive.packageShares.${key}`, "saham"))}
          </div>
        </section>
        </>
        )}

        <div className="sticky bottom-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white/95 p-3 shadow-lg backdrop-blur">
          <span className="text-xs text-slate-500">Nilai yang tampil merupakan default awal dan dapat diubah Admin.</span>
          <button type="submit" disabled={saving} className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60">{saving ? "Menyimpan..." : "Simpan Pengaturan Bonus"}</button>
        </div>
      </form>
    </div>
  );
}
