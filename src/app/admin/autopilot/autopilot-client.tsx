"use client";

import { useCallback, useEffect, useState } from "react";

type Overview = {
  generatedAt: string;
  summary: Record<string, number>;
  orderStatuses: Record<string, { count: number; amount: number }>;
  recentOrders: Array<{
    id: string; status: string; totalAmount: number; createdAt: string;
    buyerName: string; buyerEmail: string; productTitles: string[]; packageLevel: string | null;
  }>;
  recentAiIssues: Array<{
    id: string; title: string; status: string; attemptCount: number;
    lastError: string | null; lockedUntil: string | null; updatedAt: string;
  }>;
  automationReadiness: Record<string, string>;
};

const money = (value: number) => new Intl.NumberFormat("id-ID", {
  style: "currency", currency: "IDR", maximumFractionDigits: 0,
}).format(value);

const dateText = (value: string) => new Date(value).toLocaleString("id-ID", {
  dateStyle: "medium", timeStyle: "short",
});

export default function AutopilotClient() {
  const [data, setData] = useState<Overview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/admin/autopilot/overview", { cache: "no-store", credentials: "same-origin" });
      const result = await response.json();
      if (response.status === 401 || response.status === 403) {
        window.location.replace("/admin/login");
        return;
      }
      if (!response.ok || !result.success) throw new Error(result.message || "Gagal memuat ringkasan.");
      setData(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const stats = data?.summary;
  const cards = [
    ["Total order", stats?.totalOrders ?? 0],
    ["Order PAID", stats?.paidOrders ?? 0],
    ["Pendapatan order PAID", money(stats?.paidRevenue ?? 0)],
    ["Menunggu verifikasi", stats?.pendingPaymentReview ?? 0],
    ["QRIS lewat 24 jam", stats?.stalePendingQris ?? 0],
    ["Penarikan menunggu", stats?.pendingWithdrawals ?? 0],
    ["Pembelian poin menunggu", stats?.pendingPointPurchases ?? 0],
    ["AI job gagal", stats?.failedAiJobs ?? 0],
    ["AI job terkunci kedaluwarsa", stats?.stuckAiJobs ?? 0],
  ];

  return (
    <div className="auto-page">
      <div className="auto-head">
        <div>
          <div className="auto-eyebrow">PUSAT OPERASIONAL</div>
          <h1>IdeBisnisPro Autopilot</h1>
          <p>Pemantauan otomatis untuk transaksi, antrean admin, dan pekerjaan AI. Halaman ini hanya membaca data dan tidak mengubah saldo atau status pembayaran.</p>
        </div>
        <button type="button" onClick={() => void load()} disabled={loading}>{loading ? "Memuat..." : "Muat ulang"}</button>
      </div>

      {error && <div className="auto-error" role="alert">{error}</div>}
      {loading && !data ? <div className="auto-empty">Memuat data operasional...</div> : null}

      {data && <>
        <div className="auto-updated">Data diperbarui: {dateText(data.generatedAt)}</div>
        <section className="auto-grid">
          {cards.map(([label, value]) => <article className="auto-card" key={String(label)}>
            <span>{label}</span><strong>{value}</strong>
          </article>)}
        </section>

        <section className="auto-panel">
          <h2>Status kesiapan otomatisasi</h2>
          <p>Informasi ini menunjukkan kondisi integrasi saat ini, bukan status pembayaran pelanggan.</p>
          <div className="auto-readiness">
            {Object.entries(data.automationReadiness).map(([key, value]) => <div key={key}>
              <span>{key.replaceAll(/([A-Z])/g, " $1").replaceAll("_", " ")}</span>
              <strong>{value.replaceAll("_", " ")}</strong>
            </div>)}
          </div>
          <p className="auto-note">Konfirmasi pembayaran otomatis belum boleh diaktifkan sebelum penyedia pembayaran mengirim webhook yang tanda tangannya diverifikasi server.</p>
        </section>

        <section className="auto-panel">
          <h2>Antrean pembayaran</h2>
          <div className="auto-status-list">
            {Object.entries(data.orderStatuses).map(([status, item]) => <div key={status}>
              <span>{status.replaceAll("_", " ")}</span><strong>{item.count} order · {money(item.amount)}</strong>
            </div>)}
          </div>
        </section>

        <section className="auto-panel">
          <h2>Order terbaru</h2>
          {data.recentOrders.length ? <div className="auto-table-wrap"><table>
            <thead><tr><th>Order / Pembeli</th><th>Produk</th><th>Nominal</th><th>Status</th><th>Tanggal</th></tr></thead>
            <tbody>{data.recentOrders.map((order) => <tr key={order.id}>
              <td><strong>{order.id}</strong><small>{order.buyerName} · {order.buyerEmail}</small></td>
              <td>{order.packageLevel ? `Paket ${order.packageLevel}` : order.productTitles.join(", ") || "—"}</td>
              <td>{money(order.totalAmount)}</td><td>{order.status}</td><td>{dateText(order.createdAt)}</td>
            </tr>)}</tbody>
          </table></div> : <div className="auto-empty">Belum ada order.</div>}
        </section>

        <section className="auto-panel">
          <h2>Pekerjaan AI yang perlu diperiksa</h2>
          {data.recentAiIssues.length ? <div className="auto-table-wrap"><table>
            <thead><tr><th>Job</th><th>Status</th><th>Percobaan</th><th>Error terakhir</th><th>Update</th></tr></thead>
            <tbody>{data.recentAiIssues.map((job) => <tr key={job.id}>
              <td><strong>{job.title}</strong><small>{job.id}</small></td><td>{job.status}</td><td>{job.attemptCount}</td>
              <td>{job.lastError || "Tidak ada pesan error"}</td><td>{dateText(job.updatedAt)}</td>
            </tr>)}</tbody>
          </table></div> : <div className="auto-empty">Tidak ada AI job gagal atau terkunci yang tercatat.</div>}
        </section>
      </>}

      <style jsx>{`
        .auto-page{color:#19372b;min-width:0}.auto-head{display:flex;justify-content:space-between;align-items:flex-start;gap:18px;margin-bottom:20px}
        .auto-eyebrow{font-size:11px;letter-spacing:1px;font-weight:800;color:#718078}.auto-head h1{font-size:27px;margin:8px 0}
        .auto-head p,.auto-panel>p{font-size:13px;line-height:1.65;color:#718078;margin:0;max-width:850px}
        .auto-head button{border:1px solid #d7e2da;background:#fff;border-radius:8px;padding:10px 14px;font-weight:700;cursor:pointer;white-space:nowrap}
        .auto-head button:disabled{opacity:.6;cursor:wait}.auto-updated{font-size:12px;color:#718078;margin-bottom:12px}
        .auto-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin-bottom:18px}
        .auto-card,.auto-panel{background:#fff;border:1px solid #e2eae4;border-radius:12px;padding:17px;min-width:0}
        .auto-card span{display:block;color:#718078;font-size:12px;margin-bottom:8px}.auto-card strong{font-size:22px;overflow-wrap:anywhere}
        .auto-panel{margin-top:15px}.auto-panel h2{font-size:17px;margin:0 0 8px}.auto-readiness,.auto-status-list{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-top:14px}
        .auto-readiness div,.auto-status-list div{padding:11px;background:#f7faf8;border-radius:8px;display:flex;justify-content:space-between;gap:10px;font-size:12px}
        .auto-readiness strong,.auto-status-list strong{font-size:11px;text-align:right;overflow-wrap:anywhere}.auto-note{margin-top:12px!important}
        .auto-table-wrap{overflow-x:auto;margin-top:12px}table{border-collapse:collapse;width:100%;font-size:12px}th,td{text-align:left;padding:11px;border-bottom:1px solid #edf1ed;vertical-align:top}
        th{color:#718078;font-size:11px}td strong,td small{display:block}td small{color:#718078;margin-top:4px;overflow-wrap:anywhere}
        .auto-empty{padding:22px;text-align:center;color:#718078;font-size:13px}.auto-error{padding:12px;background:#fff0f0;color:#a52323;border-radius:8px;margin-bottom:14px}
        @media(max-width:760px){.auto-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.auto-head{flex-direction:column}.auto-readiness,.auto-status-list{grid-template-columns:1fr}}
      `}</style>
    </div>
  );
}
