"use client";

import { useCallback, useEffect, useState } from "react";

type PendingItem = {
  id: string;
  type: "THREAD" | "POST";
  title: string;
  threadTitle: string;
  slug: string;
  body: string;
  createdAt: string;
  author: { name: string; email: string };
};

const plainText = (value: string) =>
  value.replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();

const dateText = (value: string) =>
  new Date(value).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" });

export default function ForumModerationPage() {
  const [items, setItems] = useState<PendingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadItems = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/admin/forum-moderation", {
        cache: "no-store",
        credentials: "same-origin",
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        if (response.status === 401 || response.status === 403) {
          window.location.replace("/admin/login");
          return;
        }
        throw new Error(result.message || "Gagal memuat antrean moderasi.");
      }
      setItems(result.data || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadItems(); }, [loadItems]);

  async function moderate(item: PendingItem, status: "APPROVED" | "HIDDEN") {
    const action = status === "APPROVED" ? "menyetujui" : "menyembunyikan";
    if (!window.confirm(`Yakin ${action} konten ini?`)) return;

    setBusyId(item.id);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/admin/forum-moderation", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ id: item.id, type: item.type, status }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.message || "Moderasi gagal.");
      }
      setNotice(result.message || "Moderasi berhasil.");
      setItems((current) => current.filter((entry) => entry.id !== item.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Moderasi gagal.");
    } finally {
      setBusyId("");
    }
  }

  return (
    <section className="forum-moderation">
      <div className="fm-heading">
        <div>
          <span className="fm-eyebrow">MODERASI KONTEN</span>
          <h1>Pemeriksaan Forum</h1>
          <p>Periksa diskusi dan komentar yang terdeteksi oleh Filter Kata aktif.</p>
        </div>
        <button className="fm-refresh" onClick={() => void loadItems()} disabled={loading || !!busyId}>
          {loading ? "Memuat..." : "↻ Muat Ulang"}
        </button>
      </div>

      <div className="fm-summary">
        <strong>{items.length}</strong>
        <span>Konten menunggu pemeriksaan</span>
      </div>

      {error && <div className="fm-alert fm-error" role="alert">{error}</div>}
      {notice && <div className="fm-alert fm-success" role="status">{notice}</div>}

      {loading ? (
        <div className="fm-empty">Memuat antrean moderasi...</div>
      ) : items.length === 0 ? (
        <div className="fm-empty">
          <strong>Tidak ada konten yang menunggu pemeriksaan.</strong>
          <span>Diskusi dan komentar baru akan muncul di sini jika cocok dengan kata pada daftar Filter Kata.</span>
        </div>
      ) : (
        <div className="fm-list">
          {items.map((item) => (
            <article className="fm-card" key={item.type + item.id}>
              <div className="fm-card-top">
                <span className={item.type === "THREAD" ? "fm-type fm-thread" : "fm-type fm-comment"}>
                  {item.type === "THREAD" ? "DISKUSI BARU" : "KOMENTAR"}
                </span>
                <time>{dateText(item.createdAt)}</time>
              </div>
              <h2>{item.type === "THREAD" ? item.title : item.threadTitle}</h2>
              {item.type === "POST" && <p className="fm-context">Komentar pada diskusi tersebut</p>}
              <p className="fm-content">{plainText(item.body)}</p>
              <div className="fm-author">
                <strong>{item.author.name}</strong>
                <span>{item.author.email}</span>
              </div>
              <div className="fm-actions">
                <span className="fm-topic">Topik: {item.threadTitle}</span>
                <button className="fm-hide" disabled={!!busyId} onClick={() => void moderate(item, "HIDDEN")}>
                  {busyId === item.id ? "Memproses..." : "Sembunyikan"}
                </button>
                <button className="fm-approve" disabled={!!busyId} onClick={() => void moderate(item, "APPROVED")}>
                  {busyId === item.id ? "Memproses..." : "Setujui & Terbitkan"}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      <style jsx>{`
        .forum-moderation { color:#19372b; min-width:0; }
        .fm-heading { display:flex; justify-content:space-between; align-items:center; gap:16px; margin-bottom:22px; }
        .fm-eyebrow { color:#718078; font-size:11px; font-weight:800; letter-spacing:1px; }
        .fm-heading h1 { margin:7px 0; font-size:26px; }
        .fm-heading p { margin:0; color:#718078; font-size:13px; line-height:1.6; }
        .fm-refresh { border:1px solid #d7e2da; border-radius:8px; background:#fff; padding:11px 14px; font-weight:700; cursor:pointer; white-space:nowrap; }
        .fm-refresh:disabled,.fm-actions button:disabled { opacity:.6; cursor:wait; }
        .fm-summary { display:flex; align-items:center; gap:12px; padding:17px 19px; border:1px solid #e2eae4; border-radius:11px; background:#fff; margin-bottom:18px; }
        .fm-summary strong { font-size:26px; }
        .fm-summary span { color:#718078; font-size:13px; }
        .fm-alert { padding:12px 14px; border-radius:8px; margin-bottom:14px; font-size:13px; }
        .fm-error { background:#fff0f0; color:#a52323; }
        .fm-success { background:#e7f7ed; color:#176b43; }
        .fm-empty { display:flex; flex-direction:column; gap:8px; align-items:center; justify-content:center; min-height:180px; padding:24px; border:1px dashed #d7e2da; border-radius:12px; color:#718078; text-align:center; font-size:13px; }
        .fm-empty strong { color:#19372b; font-size:15px; }
        .fm-list { display:grid; gap:14px; }
        .fm-card { padding:18px; border:1px solid #e2eae4; border-radius:12px; background:#fff; min-width:0; }
        .fm-card-top { display:flex; align-items:center; justify-content:space-between; gap:12px; margin-bottom:12px; }
        .fm-type { padding:5px 8px; border-radius:6px; font-size:10px; font-weight:800; letter-spacing:.4px; }
        .fm-thread { background:#e8f4ed; color:#176b4d; }
        .fm-comment { background:#eef2ff; color:#3949ab; }
        .fm-card-top time,.fm-author span,.fm-context { color:#718078; font-size:12px; }
        .fm-card h2 { margin:0 0 7px; font-size:17px; line-height:1.4; }
        .fm-content { margin:12px 0 16px; padding:13px; border-radius:8px; background:#f7faf8; color:#33483c; font-size:13px; line-height:1.7; white-space:pre-wrap; overflow-wrap:anywhere; }
        .fm-author { display:flex; flex-direction:column; gap:3px; font-size:12px; }
        .fm-actions { display:flex; justify-content:flex-end; align-items:center; gap:8px; flex-wrap:wrap; margin-top:16px; }
        .fm-topic { margin-right:auto; color:#718078; font-size:12px; }
        .fm-actions button { border:0; border-radius:7px; padding:10px 12px; font-size:12px; font-weight:700; cursor:pointer; }
        .fm-hide { background:#fff0f0; color:#a52323; }
        .fm-approve { background:#176b4d; color:#fff; }
        @media(max-width:600px) {
          .fm-heading { align-items:flex-start; }
          .fm-heading h1 { font-size:22px; }
          .fm-refresh { padding:9px 10px; font-size:12px; }
          .fm-card { padding:14px; }
          .fm-actions { display:grid; grid-template-columns:1fr 1fr; }
          .fm-topic { grid-column:1/-1; }
        }
      `}</style>
    </section>
  );
}
