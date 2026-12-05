"use client";

import { useEffect, useState, type CSSProperties } from "react";

type Article = {
  id: string; category: string; question: string; answer: string;
  keywords: string[]; isPublished: boolean; sortOrder: number;
};
type Draft = Omit<Article, "id">;
type ApiResponse = { success?: boolean; message?: string; articles?: Article[] };
const empty: Draft = { category: "Produk & Ebook", question: "", answer: "", keywords: [], isPublished: true, sortOrder: 0 };
const input: CSSProperties = { width: "100%", border: "1px solid #d8e4dc", borderRadius: 9, padding: "10px 12px", fontSize: 13, color: "#19372b", background: "#fff" };
const label: CSSProperties = { display: "grid", gap: 6, fontSize: 12, fontWeight: 700, color: "#4d6255" };
const primary: CSSProperties = { border: 0, borderRadius: 8, padding: "10px 14px", background: "#176b45", color: "#fff", fontSize: 12, fontWeight: 750, cursor: "pointer" };
const secondary: CSSProperties = { border: "1px solid #d6e1d9", borderRadius: 8, padding: "9px 12px", background: "#fff", color: "#31473a", fontSize: 12, fontWeight: 700, cursor: "pointer" };

async function readApiResponse(response: Response) {
  const raw = await response.text();
  if (!raw.trim()) throw new Error("Server mengirim respons kosong. Periksa terminal npm run dev untuk melihat penyebabnya.");
  try {
    return JSON.parse(raw) as ApiResponse;
  } catch {
    throw new Error("Server tidak mengirim respons JSON yang valid. Periksa terminal npm run dev untuk melihat penyebabnya.");
  }
}

export default function HelpCenterAdminPage() {
  const [articles, setArticles] = useState<Article[]>([]);
  const [draft, setDraft] = useState<Draft>(empty);
  const [editingId, setEditingId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function load() {
    const response = await fetch("/api/admin/support/knowledge", { cache: "no-store" });
    const result = await readApiResponse(response);
    if (!response.ok || !result.success) throw new Error(result.message || "Basis pengetahuan gagal dimuat.");
    setArticles(result.articles || []);
  }
  useEffect(() => { void load().catch((e) => setError(e.message)); }, []);

  function edit(article: Article) {
    setEditingId(article.id);
    setDraft({ category: article.category, question: article.question, answer: article.answer, keywords: article.keywords || [], isPublished: article.isPublished, sortOrder: article.sortOrder });
    setError(""); setNotice("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  function reset() { setEditingId(""); setDraft(empty); }
  async function save(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/admin/support/knowledge", {
        method: editingId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...draft, id: editingId || undefined }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || "Artikel bantuan gagal disimpan.");
      setNotice(result.message); reset(); await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Terjadi kesalahan."); }
    finally { setBusy(false); }
  }
  async function remove(article: Article) {
    if (!window.confirm("Hapus pertanyaan ini dari basis pengetahuan chatbot?")) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/admin/support/knowledge?id=" + encodeURIComponent(article.id), { method: "DELETE" });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || "Artikel gagal dihapus.");
      setNotice(result.message); if (editingId === article.id) reset(); await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Terjadi kesalahan."); }
    finally { setBusy(false); }
  }

  return <main style={{ maxWidth: 1120, margin: "0 auto", color: "#19372b" }}>
    <header style={{ marginBottom: 20 }}>
      <span style={{ color: "#258052", fontSize: 10, fontWeight: 800, letterSpacing: 1.5 }}>PUSAT BANTUAN / KNOWLEDGE BASE</span>
      <h1 style={{ margin: "7px 0", fontSize: 27 }}>Basis Pengetahuan Chatbot</h1>
      <p style={{ margin: 0, color: "#718078", fontSize: 13, lineHeight: 1.6 }}>Kelola informasi resmi tentang produk, pembayaran, poin AI, referral, fitur, dan layanan IdeBisnisPro. Chatbot hanya boleh menjawab berdasarkan artikel yang dipublikasikan di sini.</p>
    </header>
    {error && <div role="alert" style={{ padding: 12, borderRadius: 9, background: "#fff1ef", color: "#a5362b", marginBottom: 13, fontSize: 13 }}>{error}</div>}
    {notice && <div role="status" style={{ padding: 12, borderRadius: 9, background: "#edf8f0", color: "#21633b", marginBottom: 13, fontSize: 13 }}>{notice}</div>}
    <form onSubmit={save} style={{ background: "#fff", border: "1px solid #e1e9e3", borderRadius: 13, padding: 18, marginBottom: 22, display: "grid", gap: 13 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
        <h2 style={{ margin: 0, fontSize: 17 }}>{editingId ? "Ubah artikel bantuan" : "Tambah artikel bantuan"}</h2>
        {editingId && <button type="button" style={secondary} onClick={reset}>Batal edit</button>}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(210px,1fr))", gap: 12 }}>
        <label style={label}>Kategori<input style={input} value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value })} placeholder="Contoh: Pembayaran" required /></label>
        <label style={label}>Urutan tampil<input style={input} type="number" value={draft.sortOrder} onChange={(e) => setDraft({ ...draft, sortOrder: Number(e.target.value) })} /></label>
      </div>
      <label style={label}>Pertanyaan<input style={input} value={draft.question} onChange={(e) => setDraft({ ...draft, question: e.target.value })} placeholder="Contoh: Bagaimana cara membeli ebook?" required minLength={5} /></label>
      <label style={label}>Jawaban resmi<textarea style={{ ...input, minHeight: 115, resize: "vertical", lineHeight: 1.6 }} value={draft.answer} onChange={(e) => setDraft({ ...draft, answer: e.target.value })} placeholder="Tuliskan jawaban yang benar dan dapat dipertanggungjawabkan..." required minLength={10} /></label>
      <label style={label}>Kata kunci (pisahkan dengan koma)<input style={input} value={draft.keywords.join(", ")} onChange={(e) => setDraft({ ...draft, keywords: e.target.value.split(",").map((v) => v.trim()).filter(Boolean) })} placeholder="qris, bukti pembayaran, verifikasi" /></label>
      <label style={{ display: "flex", gap: 9, alignItems: "center", fontSize: 12, color: "#4d6255" }}><input type="checkbox" checked={draft.isPublished} onChange={(e) => setDraft({ ...draft, isPublished: e.target.checked })} /> Publikasikan agar dapat digunakan chatbot</label>
      <div><button type="submit" disabled={busy} style={{ ...primary, opacity: busy ? .6 : 1 }}>{busy ? "Menyimpan..." : editingId ? "Simpan perubahan" : "Tambah ke basis pengetahuan"}</button></div>
    </form>
    <section>
      <div style={{ display: "flex", alignItems: "end", justifyContent: "space-between", marginBottom: 11, gap: 10 }}>
        <div><h2 style={{ margin: 0, fontSize: 18 }}>Artikel tersimpan</h2><p style={{ margin: "4px 0 0", color: "#718078", fontSize: 12 }}>Artikel aktif akan menjadi sumber jawaban chatbot.</p></div>
        <strong style={{ color: "#718078", fontSize: 12 }}>{articles.length} artikel</strong>
      </div>
      <div style={{ display: "grid", gap: 10 }}>
        {articles.map((article) => <article key={article.id} style={{ background: "#fff", border: "1px solid #e1e9e3", borderRadius: 11, padding: 15 }}>
          <div style={{ display: "flex", alignItems: "start", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginBottom: 6 }}>
                <span style={{ color: "#258052", fontSize: 10, fontWeight: 800 }}>{article.category}</span>
                <span style={{ fontSize: 10, fontWeight: 800, color: article.isPublished ? "#237143" : "#7c6b43", background: article.isPublished ? "#eaf7ee" : "#fbf5e8", borderRadius: 20, padding: "4px 7px" }}>{article.isPublished ? "DIPUBLIKASIKAN" : "DRAF"}</span>
              </div>
              <strong style={{ fontSize: 14 }}>{article.question}</strong>
              <p style={{ margin: "7px 0 0", color: "#718078", fontSize: 12, lineHeight: 1.6, whiteSpace: "pre-wrap" }}>{article.answer}</p>
              <small style={{ display: "block", marginTop: 8, color: "#8a9890" }}>Kata kunci: {(article.keywords || []).join(", ") || "—"}</small>
            </div>
            <div style={{ display: "flex", gap: 7 }}>
              <button type="button" style={secondary} onClick={() => edit(article)}>Ubah</button>
              <button type="button" style={{ ...secondary, color: "#a5362b" }} disabled={busy} onClick={() => void remove(article)}>Hapus</button>
            </div>
          </div>
        </article>)}
        {!articles.length && <div style={{ padding: 24, border: "1px dashed #cad8cf", borderRadius: 11, textAlign: "center", color: "#718078", fontSize: 13 }}>Belum ada artikel pengetahuan.</div>}
      </div>
    </section>
  </main>;
}
