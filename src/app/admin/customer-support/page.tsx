"use client";

import { useCallback, useEffect, useMemo, useState, type CSSProperties } from "react";

type Message = { id: string; sender: "VISITOR" | "BOT" | "ADMIN"; content: string; createdAt: string };
type Summary = { total: number; waitingCs: number; resolved: number };
type Conversation = {
  id: string; visitorId: string; visitorName: string | null; visitorEmail: string | null; visitorPhone: string | null;
  status: "OPEN" | "WAITING_CS" | "WAITING_USER" | "RESOLVED"; handoffReason: string | null;
  lastMessageAt: string; createdAt: string; messages: Message[];
};
const statusLabels: Record<string, string> = { OPEN: "Percakapan baru", WAITING_CS: "Menunggu CS", WAITING_USER: "Menunggu pengguna", RESOLVED: "Selesai" };
const btn: CSSProperties = { border: "1px solid #d6e1d9", borderRadius: 8, padding: "8px 11px", background: "#fff", color: "#31473a", fontSize: 11, fontWeight: 700, cursor: "pointer" };

export default function CustomerSupportAdminPage() {
  const [items, setItems] = useState<Conversation[]>([]);
  const [summary, setSummary] = useState<Summary>({ total: 0, waitingCs: 0, resolved: 0 });
  const [selectedId, setSelectedId] = useState("");
  const [filter, setFilter] = useState("ALL");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const selected = useMemo(() => items.find((item) => item.id === selectedId) || null, [items, selectedId]);

  const load = useCallback(async () => {
    const url = "/api/admin/support/conversations" + (filter === "ALL" ? "" : "?status=" + filter);
    const response = await fetch(url, { cache: "no-store" });
    const result = await response.json();
    if (!response.ok || !result.success) throw new Error(result.message || "Percakapan gagal dimuat.");
    setItems(result.conversations || []);
    setSummary(result.summary || { total: 0, waitingCs: 0, resolved: 0 });
    if (selectedId && !(result.conversations || []).some((item: Conversation) => item.id === selectedId)) setSelectedId("");
  }, [filter, selectedId]);

  useEffect(() => {
    void load().catch((e) => setError(e instanceof Error ? e.message : "Percakapan gagal dimuat."));
  }, [load]);

  async function changeStatus(status: Conversation["status"]) {
    if (!selected) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/admin/support/conversations", {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversationId: selected.id, status }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || "Status gagal diperbarui.");
      setNotice(result.message); await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Terjadi kesalahan."); }
    finally { setBusy(false); }
  }

  return <main style={{ maxWidth: 1200, margin: "0 auto", color: "#19372b" }}>
    <header style={{ marginBottom: 18, display: "flex", justifyContent: "space-between", alignItems: "end", gap: 12, flexWrap: "wrap" }}>
      <div><span style={{ color: "#258052", fontSize: 10, fontWeight: 800, letterSpacing: 1.5 }}>LAYANAN PELANGGAN / CHAT HISTORY</span><h1 style={{ margin: "7px 0", fontSize: 27 }}>Percakapan Customer Service</h1><p style={{ margin: 0, color: "#718078", fontSize: 13 }}>Pantau percakapan chatbot dan permintaan eskalasi ke WhatsApp CS.</p></div>
      <button type="button" style={btn} onClick={() => void load().catch((e) => setError(e.message))}>↻ Muat ulang</button>
    </header>
    {error && <div role="alert" style={{ padding: 11, borderRadius: 8, background: "#fff1ef", color: "#a5362b", marginBottom: 12, fontSize: 12 }}>{error}</div>}
    {notice && <div role="status" style={{ padding: 11, borderRadius: 8, background: "#edf8f0", color: "#21633b", marginBottom: 12, fontSize: 12 }}>{notice}</div>}
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))", gap: 10, marginBottom: 14 }}>
      {[{ label: "Total percakapan", value: summary.total }, { label: "Menunggu CS", value: summary.waitingCs }, { label: "Selesai", value: summary.resolved }].map((item) => <div key={item.label} style={{ padding: 14, background: "#fff", border: "1px solid #e1e9e3", borderRadius: 10 }}><small style={{ color: "#718078", fontSize: 11 }}>{item.label}</small><strong style={{ display: "block", marginTop: 5, fontSize: 23 }}>{item.value}</strong></div>)}
    </div>
    <div style={{ display: "grid", gridTemplateColumns: "minmax(260px,360px) minmax(0,1fr)", gap: 14, alignItems: "start" }}>
      <section style={{ background: "#fff", border: "1px solid #e1e9e3", borderRadius: 12, overflow: "hidden" }}>
        <div style={{ padding: 13, borderBottom: "1px solid #e8eee9" }}>
          <label style={{ fontSize: 11, fontWeight: 700, color: "#64756a" }}>Filter status</label>
          <select value={filter} onChange={(e) => setFilter(e.target.value)} style={{ display: "block", width: "100%", marginTop: 6, padding: 9, border: "1px solid #d6e1d9", borderRadius: 8, background: "#fff", fontSize: 12 }}>
            <option value="ALL">Semua percakapan</option><option value="WAITING_CS">Menunggu CS</option><option value="OPEN">Percakapan baru</option><option value="WAITING_USER">Menunggu pengguna</option><option value="RESOLVED">Selesai</option>
          </select>
        </div>
        <div style={{ maxHeight: 650, overflowY: "auto" }}>
          {items.map((item) => <button key={item.id} type="button" onClick={() => setSelectedId(item.id)} style={{ display: "block", width: "100%", textAlign: "left", padding: 13, border: 0, borderBottom: "1px solid #edf1ee", background: selectedId === item.id ? "#eff8f2" : "#fff", cursor: "pointer" }}>
            <span style={{ display: "flex", justifyContent: "space-between", gap: 7, alignItems: "center" }}><strong style={{ fontSize: 12 }}>{item.visitorName || "Pengunjung"}</strong><small style={{ color: "#849188", fontSize: 10 }}>{new Date(item.lastMessageAt).toLocaleString("id-ID")}</small></span>
            <span style={{ display: "block", marginTop: 5, color: "#718078", fontSize: 11 }}>{item.messages[item.messages.length - 1]?.content.slice(0, 90) || "Belum ada pesan"}</span>
            <span style={{ display: "inline-block", marginTop: 7, borderRadius: 20, padding: "3px 7px", background: item.status === "WAITING_CS" ? "#fff3df" : item.status === "RESOLVED" ? "#edf2ef" : "#eaf7ee", color: item.status === "WAITING_CS" ? "#8a5b12" : "#286144", fontSize: 9, fontWeight: 800 }}>{statusLabels[item.status]}</span>
          </button>)}
          {!items.length && <p style={{ padding: 20, color: "#718078", fontSize: 12, textAlign: "center" }}>Belum ada percakapan.</p>}
        </div>
      </section>
      <section style={{ minHeight: 440, background: "#fff", border: "1px solid #e1e9e3", borderRadius: 12, padding: 16 }}>
        {!selected ? <div style={{ padding: 60, textAlign: "center", color: "#718078", fontSize: 13 }}>Pilih percakapan untuk melihat riwayat dan alasan eskalasi.</div> : <>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap", alignItems: "start", borderBottom: "1px solid #e8eee9", paddingBottom: 13 }}>
            <div><strong style={{ fontSize: 15 }}>{selected.visitorName || "Pengunjung"}</strong><div style={{ marginTop: 4, color: "#718078", fontSize: 11 }}>{selected.visitorEmail || "Email tidak diberikan"} · {selected.visitorPhone || "Telepon tidak diberikan"}</div><small style={{ display: "block", marginTop: 5, color: "#8a9890" }}>ID: {selected.id}</small></div>
            <select aria-label="Ubah status percakapan" value={selected.status} disabled={busy} onChange={(e) => void changeStatus(e.target.value as Conversation["status"])} style={{ border: "1px solid #d6e1d9", borderRadius: 8, padding: 8, background: "#fff", fontSize: 11 }}>
              <option value="OPEN">Percakapan baru</option><option value="WAITING_CS">Menunggu CS</option><option value="WAITING_USER">Menunggu pengguna</option><option value="RESOLVED">Selesai</option>
            </select>
          </div>
          {selected.handoffReason && <div style={{ marginTop: 12, padding: 11, borderRadius: 9, background: "#fff8eb", border: "1px solid #f1dfb9", color: "#79551a", fontSize: 12 }}><strong>Alasan eskalasi:</strong> {selected.handoffReason}</div>}
          <div style={{ display: "grid", gap: 9, padding: "16px 0", maxHeight: 500, overflowY: "auto" }}>
            {selected.messages.map((message) => <div key={message.id} style={{ justifySelf: message.sender === "VISITOR" ? "end" : "start", maxWidth: "88%", padding: 11, borderRadius: 10, background: message.sender === "VISITOR" ? "#e3f3e8" : "#f4f7f5", fontSize: 12, lineHeight: 1.55, whiteSpace: "pre-wrap" }}>
              <strong style={{ display: "block", marginBottom: 4, fontSize: 10, color: "#54705f" }}>{message.sender === "VISITOR" ? "PENGUNJUNG" : message.sender === "BOT" ? "CHATBOT" : "ADMIN"}</strong>{message.content}
              <small style={{ display: "block", marginTop: 5, color: "#87938b", fontSize: 9 }}>{new Date(message.createdAt).toLocaleString("id-ID")}</small>
            </div>)}
          </div>
          <div style={{ borderTop: "1px solid #e8eee9", paddingTop: 12, color: "#718078", fontSize: 11, lineHeight: 1.6 }}>
            Riwayat ini merupakan log chatbot dan permintaan bantuan. Komunikasi langsung dengan pengguna dilanjutkan melalui WhatsApp setelah pengguna menekan tombol eskalasi. Perubahan status di sini hanya untuk pencatatan, bukan mengirim pesan WhatsApp.
            <div style={{ marginTop: 10 }}><a href="https://wa.me/6285163617149?text=Halo%20Customer%20Service%20IdeBisnisPro" target="_blank" rel="noopener noreferrer" style={{ ...btn, display: "inline-block", textDecoration: "none" }}>Buka WhatsApp CS</a></div>
          </div>
        </>}
      </section>
    </div>
  </main>;
}
