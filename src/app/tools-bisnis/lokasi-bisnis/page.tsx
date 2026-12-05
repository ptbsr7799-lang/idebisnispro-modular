"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { FormEvent } from "react";
import "./lokasi-bisnis.css";

type Report = {
  ringkasanEksekutif?: string;
  rekomendasiLokasi?: Array<{ namaArea?: string; alasan?: string; kecocokan?: string; risiko?: string }>;
  ukuranPasar?: { segmen?: string; estimasi?: string; dasarAsumsi?: string; tingkatKeyakinan?: string };
  personaTarget?: Array<{ namaPersona?: string; profil?: string; kebutuhan?: string; dayaBeli?: string; kebiasaanPembelian?: string }>;
  analisisPersaingan?: { petaKompetisi?: string; pesaingTipikal?: string; celahPasar?: string };
  modelBisnis?: { model?: string; sumberPendapatan?: string; strategiHarga?: string; kanalPenjualan?: string };
  estimasiModalMVP?: { rentang?: string; rincian?: Array<{ komponen?: string; estimasi?: string }>; catatan?: string };
  rencanaValidasi?: Array<{ langkah?: string; cara?: string; indikatorBerhasil?: string }>;
  asumsiDanKeterbatasan?: string;
};

function TextBlock({ value }: { value?: string }) {
  return value ? <p>{value}</p> : null;
}

export default function LokasiBisnisPage() {
  const [form, setForm] = useState({ idea: "", product: "", location: "", audience: "", budget: "" });
  const [report, setReport] = useState<Report | null>(null);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState({ enabled: false, quota: 5, used: 0, periodKey: "" });
  const [error, setError] = useState("");

  async function loadStatus() {
    try {
      const response = await fetch("/api/member/tools-bisnis/lokasi-bisnis", { cache: "no-store" });
      const data = await response.json();
      if (response.ok && data.success) setStatus(data);
      else if (response.status === 401) window.location.replace("/login");
      else setError(data.message || "Status tool gagal dimuat.");
    } catch { setError("Tidak dapat memuat status kuota."); }
  }

  useEffect(() => { void loadStatus(); }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setLoading(true); setError(""); setReport(null);
    try {
      const response = await fetch("/api/member/tools-bisnis/lokasi-bisnis", {
        method: "POST", headers: { "Content-Type": "application/json" },
        credentials: "same-origin", body: JSON.stringify(form),
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.message || "Analisis gagal dibuat.");
      setReport(data.result as Report);
      setStatus((current) => ({ ...current, used: data.usage?.used ?? current.used }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Analisis gagal dibuat.");
      await loadStatus();
    } finally { setLoading(false); }
  }

  return (
    <main className="location-tool">
      <header className="location-hero">
        <Link href="/" className="location-back">← Kembali ke Dashboard</Link>
        <div className="location-kicker">IDE BISNISPRO · RISET AWAL USAHA</div>
        <h1>AI Lokasi Bisnis Generator</h1>
        <p>Temukan area yang layak diteliti, pahami calon pelanggan, petakan persaingan, dan susun estimasi modal awal sebelum memulai usaha.</p>
        <div className="location-quota">
          <span>Kuota analisis bulan ini</span>
          <strong>{status.used} / {status.quota}</strong>
          <div className="location-progress"><i style={{ width: Math.min(100, status.quota ? status.used / status.quota * 100 : 0) + "%" }} /></div>
          <small>{status.periodKey || "Memuat periode"} · Tidak menggunakan poin</small>
        </div>
      </header>

      {!status.enabled && <div className="location-alert">Layanan ini sedang dinonaktifkan atau belum diaktifkan Admin.</div>}
      {error && <div className="location-alert" role="alert">{error}</div>}

      <section className="location-form-panel">
        <div className="location-section-title"><span>01</span><div><h2>Ceritakan rencana bisnis Anda</h2><p>Isi informasi dasar agar rekomendasi lebih relevan dengan kondisi daerah sasaran.</p></div></div>
        <form onSubmit={submit}>
          <label>Ide bisnis <b>*</b><textarea required maxLength={1500} value={form.idea} onChange={e => setForm({ ...form, idea: e.target.value })} placeholder="Contoh: usaha makanan sehat siap antar untuk pekerja kantor..." /></label>
          <div className="location-form-grid">
            <label>Produk atau jasa<input value={form.product} onChange={e => setForm({ ...form, product: e.target.value })} placeholder="Contoh: rice bowl sehat, katering harian" /></label>
            <label>Kota / kabupaten sasaran <b>*</b><input required value={form.location} onChange={e => setForm({ ...form, location: e.target.value })} placeholder="Contoh: Surabaya, Jawa Timur" /></label>
            <label>Target pelanggan / niche<input value={form.audience} onChange={e => setForm({ ...form, audience: e.target.value })} placeholder="Contoh: karyawan usia 22–40 tahun" /></label>
            <label>Perkiraan modal tersedia<input value={form.budget} onChange={e => setForm({ ...form, budget: e.target.value })} placeholder="Contoh: Rp10–20 juta" /></label>
          </div>
          <button className="location-submit" type="submit" disabled={loading || !status.enabled || status.used >= status.quota}>
            {loading ? "Sedang menganalisis..." : "Buat Analisis Lokasi Bisnis"}
          </button>
          <small className="location-disclaimer">Analisis menggunakan AI yang tersedia di sistem. Tanpa integrasi Google Maps atau data lokasi real-time; estimasi pasar dan persaingan perlu diverifikasi langsung.</small>
        </form>
      </section>

      {report && <section className="location-report">
        <div className="location-report-heading"><span>HASIL ANALISIS</span><h2>Peta Peluang Lokasi Bisnis</h2><p>{report.ringkasanEksekutif}</p></div>
        <div className="location-report-grid">
          <article className="location-report-card location-wide"><h3>Rekomendasi area potensial</h3>
            {(report.rekomendasiLokasi || []).map((item, i) => <div className="location-item" key={i}><h4>{i + 1}. {item.namaArea}</h4><TextBlock value={item.alasan} /><TextBlock value={item.kecocokan} /><p className="location-risk">Perlu diperhatikan: {item.risiko || "-"}</p></div>)}
          </article>
          <article className="location-report-card"><h3>Ukuran & potensi pasar</h3><strong>{report.ukuranPasar?.estimasi}</strong><TextBlock value={report.ukuranPasar?.segmen} /><TextBlock value={report.ukuranPasar?.dasarAsumsi} /><small>Tingkat keyakinan: {report.ukuranPasar?.tingkatKeyakinan || "Belum ditentukan"}</small></article>
          <article className="location-report-card"><h3>Target pelanggan</h3>
            {(report.personaTarget || []).map((item, i) => <div className="location-item" key={i}><h4>{item.namaPersona}</h4><TextBlock value={item.profil} /><TextBlock value={item.kebutuhan} /><TextBlock value={"Daya beli: " + (item.dayaBeli || "-")} /><TextBlock value={"Kebiasaan: " + (item.kebiasaanPembelian || "-")} /></div>)}
          </article>
          <article className="location-report-card"><h3>Analisis persaingan</h3><TextBlock value={report.analisisPersaingan?.petaKompetisi} /><TextBlock value={report.analisisPersaingan?.pesaingTipikal} /><strong>Celah pasar</strong><TextBlock value={report.analisisPersaingan?.celahPasar} /></article>
          <article className="location-report-card"><h3>Model bisnis yang disarankan</h3><strong>{report.modelBisnis?.model}</strong><TextBlock value={report.modelBisnis?.sumberPendapatan} /><TextBlock value={report.modelBisnis?.strategiHarga} /><TextBlock value={report.modelBisnis?.kanalPenjualan} /></article>
          <article className="location-report-card"><h3>Estimasi modal MVP</h3><strong>{report.estimasiModalMVP?.rentang}</strong>
            {(report.estimasiModalMVP?.rincian || []).map((item, i) => <div className="location-cost" key={i}><span>{item.komponen}</span><b>{item.estimasi}</b></div>)}<TextBlock value={report.estimasiModalMVP?.catatan} /></article>
          <article className="location-report-card location-wide"><h3>Langkah validasi sebelum mengeluarkan modal</h3>
            {(report.rencanaValidasi || []).map((item, i) => <div className="location-item" key={i}><h4>{i + 1}. {item.langkah}</h4><TextBlock value={item.cara} /><p className="location-success">Indikator berhasil: {item.indikatorBerhasil}</p></div>)}
          </article>
          <article className="location-report-card location-wide"><h3>Asumsi dan keterbatasan</h3><TextBlock value={report.asumsiDanKeterbatasan} /></article>
        </div>
      </section>}
    </main>
  );
}
