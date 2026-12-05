"use client";

import { useCallback, useEffect, useState } from "react";

type Review = {
  id: string; rating: number; content: string; status: "PENDING" | "APPROVED" | "HIDDEN";
  createdAt: string; ebook: { id: string; title: string; slug: string };
  user: { id: string; name: string; email: string };
};
type EbookSetting = {
  id: string; title: string; showViews: boolean; showSales: boolean;
  showRating: boolean; showTestimonials: boolean; reviewsEnabled: boolean;
};

const statusLabels: Record<string, string> = {
  ALL: "Semua", PENDING: "Menunggu", APPROVED: "Diterbitkan", HIDDEN: "Disembunyikan",
};

export default function AdminEbookReviewsPage() {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [ebooks, setEbooks] = useState<EbookSetting[]>([]);
  const [status, setStatus] = useState("PENDING");
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState("");
  const [savingSettings, setSavingSettings] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const response = await fetch(`/api/admin/ebook-reviews?status=${status}`, { cache: "no-store" });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || "Data gagal dimuat.");
      setReviews(result.data || []); setEbooks(result.ebooks || []); setCounts(result.counts || {});
    } catch (e) {
      setError(e instanceof Error ? e.message : "Data ulasan gagal dimuat.");
    } finally { setLoading(false); }
  }, [status]);

  useEffect(() => { void load(); }, [load]);

  async function moderate(id: string, nextStatus: "APPROVED" | "HIDDEN") {
    setSavingId(id); setMessage(""); setError("");
    try {
      const response = await fetch("/api/admin/ebook-reviews", {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "MODERATE_REVIEW", id, status: nextStatus }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || "Moderasi gagal.");
      setMessage(result.message); await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Moderasi gagal."); }
    finally { setSavingId(""); }
  }

  async function updateSetting(ebook: EbookSetting, key: "showViews" | "showSales" | "showRating" | "showTestimonials" | "reviewsEnabled", value: boolean) {
    const next = { ...ebook, [key]: value };
    setEbooks((items) => items.map((item) => item.id === ebook.id ? next : item));
    setSavingSettings(ebook.id); setMessage(""); setError("");
    try {
      const response = await fetch("/api/admin/ebook-reviews", {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "UPDATE_SETTINGS", ebookId: ebook.id,
          showViews: next.showViews, showSales: next.showSales,
          showRating: next.showRating, showTestimonials: next.showTestimonials, reviewsEnabled: next.reviewsEnabled,
        }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || "Pengaturan gagal disimpan.");
      setMessage(result.message);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Pengaturan gagal disimpan.");
      await load();
    } finally { setSavingSettings(""); }
  }

  const date = (value: string) => new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium", timeStyle: "short",
  }).format(new Date(value));

  return (
    <div style={{ color: "#172033", padding: 4 }}>
      <div style={{ marginBottom: 22 }}>
        <h1 style={{ margin: 0, fontSize: 25, fontWeight: 800 }}>Rating & Testimonial Ebook</h1>
        <p style={{ marginTop: 7, color: "#64748b", fontSize: 13 }}>Moderasi ulasan pembeli dan atur statistik yang ditampilkan pada katalog ebook.</p>
      </div>

      {message && <div style={{ marginBottom: 14, padding: 12, borderRadius: 10, background: "#ecfdf5", color: "#047857", fontSize: 13 }}>{message}</div>}
      {error && <div style={{ marginBottom: 14, padding: 12, borderRadius: 10, background: "#fef2f2", color: "#b91c1c", fontSize: 13 }}>{error}</div>}

      <section style={{ background: "white", border: "1px solid #e5eaf2", borderRadius: 14, padding: 16, marginBottom: 22 }}>
        <h2 style={{ margin: "0 0 4px", fontSize: 17, fontWeight: 800 }}>Kontrol Tampilan per Ebook</h2>
        <p style={{ margin: "0 0 14px", color: "#64748b", fontSize: 12 }}>Admin dapat mengaktifkan atau menyembunyikan statistik dan menutup pengiriman testimonial untuk setiap produk.</p>
        {ebooks.length === 0 ? <p style={{ color: "#64748b", fontSize: 13 }}>Belum ada ebook.</p> : (
          <div style={{ display: "grid", gap: 12 }}>
            {ebooks.map((ebook) => (
              <div key={ebook.id} style={{ border: "1px solid #e5eaf2", borderRadius: 12, padding: 13 }}>
                <strong style={{ display: "block", marginBottom: 10, fontSize: 13 }}>{ebook.title}</strong>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "9px 18px" }}>
                  {([
                    ["showViews", "Tampilkan views"],
                    ["showSales", "Tampilkan terjual"],
                    ["showRating", "Tampilkan rating"],
                    ["showTestimonials", "Tampilkan testimonial"],
                    ["reviewsEnabled", "Izinkan testimonial baru"],
                  ] as const).map(([key, label]) => (
                    <label key={key} style={{ display: "inline-flex", alignItems: "center", gap: 7, fontSize: 12, color: "#475569" }}>
                      <input type="checkbox" checked={ebook[key]} disabled={savingSettings === ebook.id}
                        onChange={(e) => void updateSetting(ebook, key, e.target.checked)} />
                      {label}
                    </label>
                  ))}
                </div>
                {savingSettings === ebook.id && <small style={{ color: "#2563eb" }}>Menyimpan pengaturan...</small>}
              </div>
            ))}
          </div>
        )}
      </section>

      <section style={{ background: "white", border: "1px solid #e5eaf2", borderRadius: 14, padding: 16 }}>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 12, marginBottom: 14 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 17, fontWeight: 800 }}>Daftar Testimonial</h2>
            <p style={{ margin: "4px 0 0", color: "#64748b", fontSize: 12 }}>Menunggu: {counts.PENDING || 0} · Diterbitkan: {counts.APPROVED || 0} · Disembunyikan: {counts.HIDDEN || 0}</p>
          </div>
          <select value={status} onChange={(e) => setStatus(e.target.value)} style={{ height: 38, border: "1px solid #cbd5e1", borderRadius: 9, padding: "0 10px", fontSize: 12 }}>
            {Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>
        {loading ? <p style={{ padding: 25, textAlign: "center", color: "#64748b" }}>Memuat testimonial...</p> :
          reviews.length === 0 ? <p style={{ padding: 25, textAlign: "center", color: "#64748b" }}>Belum ada testimonial pada filter ini.</p> :
          <div style={{ display: "grid", gap: 12 }}>
            {reviews.map((review) => (
              <article key={review.id} style={{ border: "1px solid #e5eaf2", borderRadius: 12, padding: 14 }}>
                <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 8 }}>
                  <div>
                    <strong style={{ fontSize: 13 }}>{review.ebook.title}</strong>
                    <div style={{ marginTop: 3, color: "#64748b", fontSize: 11 }}>{review.user.name} · {review.user.email} · {date(review.createdAt)}</div>
                  </div>
                  <span style={{ color: "#d97706", fontWeight: 800, fontSize: 14 }}>{"★".repeat(review.rating)}{"☆".repeat(5-review.rating)}</span>
                </div>
                <p style={{ whiteSpace: "pre-wrap", margin: "12px 0", fontSize: 13, lineHeight: 1.65 }}>{review.content}</p>
                <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                  <span style={{ borderRadius: 99, padding: "4px 9px", background: review.status === "APPROVED" ? "#dcfce7" : review.status === "PENDING" ? "#fef3c7" : "#f1f5f9", color: review.status === "APPROVED" ? "#166534" : review.status === "PENDING" ? "#92400e" : "#475569", fontSize: 10, fontWeight: 800 }}>{statusLabels[review.status]}</span>
                  {review.status !== "APPROVED" && <button disabled={savingId === review.id} onClick={() => void moderate(review.id, "APPROVED")} style={{ border: 0, borderRadius: 8, padding: "7px 11px", background: "#2563eb", color: "white", fontSize: 11, fontWeight: 700, cursor: "pointer" }}>Terbitkan</button>}
                  {review.status !== "HIDDEN" && <button disabled={savingId === review.id} onClick={() => void moderate(review.id, "HIDDEN")} style={{ border: "1px solid #cbd5e1", borderRadius: 8, padding: "7px 11px", background: "white", color: "#475569", fontSize: 11, fontWeight: 700, cursor: "pointer" }}>Sembunyikan</button>}
                </div>
              </article>
            ))}
          </div>
        }
      </section>
    </div>
  );
}
