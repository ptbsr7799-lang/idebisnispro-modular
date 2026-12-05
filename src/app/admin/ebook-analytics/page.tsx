"use client";

import { useCallback, useEffect, useState } from "react";

type Metrics = {
  productClicks: number;
  uniqueVisitors: number;
  buyClicks: number;
  checkoutStarted: number;
  paidOrders: number;
  revenue: number;
  visitorToPaidRate: number;
  checkoutToPaidRate: number;
};
type EbookRow = Metrics & { ebookId: string; title: string };
type CampaignRow = Metrics & { source: string; medium: string; campaign: string };
type EbookOption = { id: string; title: string };

const emptyMetrics: Metrics = {
  productClicks: 0, uniqueVisitors: 0, buyClicks: 0, checkoutStarted: 0,
  paidOrders: 0, revenue: 0, visitorToPaidRate: 0, checkoutToPaidRate: 0,
};

const number = (value: number) => new Intl.NumberFormat("id-ID").format(value || 0);
const money = (value: number) => new Intl.NumberFormat("id-ID", {
  style: "currency", currency: "IDR", maximumFractionDigits: 0,
}).format(value || 0);

function dateInput(date: Date) {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

export default function AdminEbookAnalyticsPage() {
  const today = new Date();
  const monthAgo = new Date();
  monthAgo.setDate(monthAgo.getDate() - 29);

  const [from, setFrom] = useState(dateInput(monthAgo));
  const [to, setTo] = useState(dateInput(today));
  const [ebookId, setEbookId] = useState("");
  const [ebooks, setEbooks] = useState<EbookOption[]>([]);
  const [summary, setSummary] = useState<Metrics>(emptyMetrics);
  const [perEbook, setPerEbook] = useState<EbookRow[]>([]);
  const [campaigns, setCampaigns] = useState<CampaignRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [truncated, setTruncated] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const query = new URLSearchParams({ from, to });
      if (ebookId) query.set("ebookId", ebookId);
      const response = await fetch("/api/admin/ebook-analytics?" + query.toString(), {
        cache: "no-store",
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || "Laporan gagal dimuat.");
      setSummary(result.summary || emptyMetrics);
      setEbooks(result.ebooks || []);
      setPerEbook(result.perEbook || []);
      setCampaigns(result.campaigns || []);
      setTruncated(Boolean(result.truncated));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Laporan analitik gagal dimuat.");
    } finally {
      setLoading(false);
    }
  }, [from, to, ebookId]);

  useEffect(() => { void load(); }, [load]);

  const cards = [
    ["Pengunjung unik", number(summary.uniqueVisitors), "Orang yang membuka detail ebook"],
    ["Total klik produk", number(summary.productClicks), "Termasuk klik berulang"],
    ["Klik tombol Beli", number(summary.buyClicks), "Minat untuk membeli"],
    ["Checkout dimulai", number(summary.checkoutStarted), "Pesanan berhasil dibuat"],
    ["Pembelian berhasil", number(summary.paidOrders), "Order berstatus PAID"],
    ["Pendapatan", money(summary.revenue), "Dari pesanan teratribusi"],
  ];

  return (
    <div style={{ color: "#172033", padding: 4 }}>
      <div style={{ marginBottom: 20 }}>
        <h1 style={{ margin: 0, fontSize: 25, fontWeight: 800 }}>Analitik & Performa Ebook</h1>
        <p style={{ marginTop: 7, color: "#64748b", fontSize: 13 }}>
          Pantau perjalanan pengunjung dari klik produk, minat beli, checkout, hingga pembayaran berhasil.
        </p>
      </div>

      <section style={{ display: "flex", flexWrap: "wrap", alignItems: "end", gap: 12, padding: 15, background: "white", border: "1px solid #e5eaf2", borderRadius: 14, marginBottom: 18 }}>
        <label style={{ display: "grid", gap: 5, fontSize: 12, color: "#64748b" }}>
          Dari tanggal
          <input type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} style={{ border: "1px solid #cbd5e1", borderRadius: 8, padding: "8px 10px", color: "#172033" }} />
        </label>
        <label style={{ display: "grid", gap: 5, fontSize: 12, color: "#64748b" }}>
          Sampai tanggal
          <input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} style={{ border: "1px solid #cbd5e1", borderRadius: 8, padding: "8px 10px", color: "#172033" }} />
        </label>
        <label style={{ display: "grid", gap: 5, minWidth: 210, fontSize: 12, color: "#64748b" }}>
          Pilih ebook
          <select value={ebookId} onChange={(e) => setEbookId(e.target.value)} style={{ border: "1px solid #cbd5e1", borderRadius: 8, padding: "9px 10px", color: "#172033", background: "white" }}>
            <option value="">Semua ebook</option>
            {ebooks.map((ebook) => <option key={ebook.id} value={ebook.id}>{ebook.title}</option>)}
          </select>
        </label>
        <button type="button" onClick={() => void load()} disabled={loading} style={{ border: 0, borderRadius: 8, padding: "10px 16px", background: "#2563eb", color: "white", fontWeight: 700, cursor: "pointer", opacity: loading ? .65 : 1 }}>
          {loading ? "Memuat..." : "Terapkan Filter"}
        </button>
      </section>

      {error && <div style={{ padding: 12, borderRadius: 10, background: "#fef2f2", color: "#b91c1c", marginBottom: 16, fontSize: 13 }}>{error}</div>}
      {truncated && <div style={{ padding: 12, borderRadius: 10, background: "#fffbeb", color: "#92400e", marginBottom: 16, fontSize: 12 }}>Data yang ditampilkan mencapai batas 20.000 aktivitas. Persempit periode untuk laporan yang lebih lengkap.</div>}

      <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(155px, 1fr))", gap: 12, marginBottom: 18 }}>
        {cards.map(([label, value, note]) => (
          <div key={label} style={{ background: "white", border: "1px solid #e5eaf2", borderRadius: 13, padding: 15 }}>
            <div style={{ color: "#64748b", fontSize: 12, fontWeight: 600 }}>{label}</div>
            <div style={{ color: "#172033", fontSize: 23, fontWeight: 800, marginTop: 7, overflowWrap: "anywhere" }}>{loading ? "—" : value}</div>
            <div style={{ color: "#94a3b8", fontSize: 11, marginTop: 5 }}>{note}</div>
          </div>
        ))}
      </section>

      <section style={{ background: "white", border: "1px solid #e5eaf2", borderRadius: 14, padding: 16, marginBottom: 18 }}>
        <h2 style={{ margin: "0 0 4px", fontSize: 17, fontWeight: 800 }}>Rasio Konversi</h2>
        <p style={{ color: "#64748b", fontSize: 12, margin: "0 0 14px" }}>Angka menunjukkan proporsi pengunjung unik yang membeli dan checkout yang berakhir menjadi pembelian.</p>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 16 }}>
          <div><div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, marginBottom: 7 }}><strong>Pengunjung → Pembeli</strong><strong>{summary.visitorToPaidRate}%</strong></div><div style={{ height: 9, background: "#e2e8f0", borderRadius: 99, overflow: "hidden" }}><div style={{ height: "100%", width: Math.min(100, summary.visitorToPaidRate) + "%", background: "#2563eb", borderRadius: 99 }} /></div></div>
          <div><div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, marginBottom: 7 }}><strong>Checkout → Pembeli</strong><strong>{summary.checkoutToPaidRate}%</strong></div><div style={{ height: 9, background: "#e2e8f0", borderRadius: 99, overflow: "hidden" }}><div style={{ height: "100%", width: Math.min(100, summary.checkoutToPaidRate) + "%", background: "#059669", borderRadius: 99 }} /></div></div>
        </div>
      </section>

      <section style={{ background: "white", border: "1px solid #e5eaf2", borderRadius: 14, padding: 16, marginBottom: 18 }}>
        <h2 style={{ margin: "0 0 12px", fontSize: 17, fontWeight: 800 }}>Performa per Ebook</h2>
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 780, fontSize: 12 }}>
            <thead><tr style={{ color: "#64748b", textAlign: "left", borderBottom: "1px solid #e2e8f0" }}>{["Nama Ebook", "Pengunjung", "Klik Produk", "Klik Beli", "Checkout", "Terjual", "Konversi", "Pendapatan"].map((h) => <th key={h} style={{ padding: "10px 8px" }}>{h}</th>)}</tr></thead>
            <tbody>
              {perEbook.map((row) => <tr key={row.ebookId} style={{ borderBottom: "1px solid #f1f5f9" }}>
                <td style={{ padding: "11px 8px", fontWeight: 700 }}>{row.title}</td><td>{number(row.uniqueVisitors)}</td><td>{number(row.productClicks)}</td><td>{number(row.buyClicks)}</td><td>{number(row.checkoutStarted)}</td><td style={{ fontWeight: 800, color: "#047857" }}>{number(row.paidOrders)}</td><td>{row.visitorToPaidRate}%</td><td>{money(row.revenue)}</td>
              </tr>)}
              {!loading && perEbook.length === 0 && <tr><td colSpan={8} style={{ padding: 20, textAlign: "center", color: "#94a3b8" }}>Belum ada aktivitas pada periode ini.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      <section style={{ background: "white", border: "1px solid #e5eaf2", borderRadius: 14, padding: 16 }}>
        <h2 style={{ margin: "0 0 4px", fontSize: 17, fontWeight: 800 }}>Performa Kampanye Iklan</h2>
        <p style={{ margin: "0 0 12px", color: "#64748b", fontSize: 12 }}>Berdasarkan parameter UTM pada tautan iklan. Transaksi dihitung berhasil setelah status pesanan menjadi PAID.</p>
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 700, fontSize: 12 }}>
            <thead><tr style={{ color: "#64748b", textAlign: "left", borderBottom: "1px solid #e2e8f0" }}>{["Sumber", "Media", "Kampanye", "Klik Produk", "Checkout", "Pembelian", "Konversi", "Pendapatan"].map((h) => <th key={h} style={{ padding: "10px 8px" }}>{h}</th>)}</tr></thead>
            <tbody>
              {campaigns.map((row, i) => <tr key={row.source + row.medium + row.campaign + i} style={{ borderBottom: "1px solid #f1f5f9" }}>
                <td style={{ padding: "11px 8px" }}>{row.source}</td><td>{row.medium}</td><td style={{ fontWeight: 700 }}>{row.campaign}</td><td>{number(row.productClicks)}</td><td>{number(row.checkoutStarted)}</td><td style={{ fontWeight: 800, color: "#047857" }}>{number(row.paidOrders)}</td><td>{row.visitorToPaidRate}%</td><td>{money(row.revenue)}</td>
              </tr>)}
              {!loading && campaigns.length === 0 && <tr><td colSpan={8} style={{ padding: 20, textAlign: "center", color: "#94a3b8" }}>Belum ada data kampanye. Gunakan tautan dengan parameter UTM.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
      <p style={{ color: "#94a3b8", fontSize: 11, marginTop: 12 }}>Catatan: pengunjung unik dihitung dari cookie browser. Pembelian lama sebelum fitur analitik aktif tidak memiliki atribusi kampanye historis.</p>
    </div>
  );
}
