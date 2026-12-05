"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import type { BusinessStrategy } from "./strategi-data";
import "./strategi-library.css";

type Props = {
  title: string;
  description: string;
  featureKey: string;
  strategies: BusinessStrategy[];
};

export default function StrategyLibrary({ title, description, featureKey, strategies }: Props) {
  const [access, setAccess] = useState<"loading" | "granted" | "denied">("loading");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("Semua kategori");
  const [copiedId, setCopiedId] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/member/tools-bisnis", { cache: "no-store", credentials: "same-origin" })
      .then(async (response) => {
        const result = await response.json();
        if (!active) return;
        if (response.status === 401) {
          window.location.replace("/login");
          return;
        }
        setAccess(response.ok && result.success && Array.isArray(result.data) && result.data.some((item: { featureKey: string }) => item.featureKey === featureKey) ? "granted" : "denied");
      })
      .catch(() => { if (active) setAccess("denied"); });
    return () => { active = false; };
  }, [featureKey]);

  const categories = useMemo(() => ["Semua kategori", ...Array.from(new Set(strategies.map((item) => item.category)))], [strategies]);
  const filtered = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase("id");
    return strategies.filter((item) => (category === "Semua kategori" || item.category === category) && (!needle || (item.title + " " + item.detail + " " + item.category).toLocaleLowerCase("id").includes(needle)));
  }, [strategies, query, category]);

  async function copyStrategy(item: BusinessStrategy) {
    const text = item.id + ". " + item.title + "\n" + item.detail;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(item.id);
      window.setTimeout(() => setCopiedId((current) => current === item.id ? null : current), 1800);
    } catch {
      setCopiedId(null);
    }
  }

  return (
    <main className="strategy-library">
      <header className="strategy-hero">
        <Link href="/" className="strategy-back">← Kembali ke Dashboard</Link>
        <div className="strategy-eyebrow">IDEBISNISPRO · TOOLS BISNIS PEMULA</div>
        <h1>{title}</h1>
        <p>{description}</p>
        <div className="strategy-hero-meta"><strong>{strategies.length} contoh strategi</strong><span>•</span><span>Tanpa poin AI</span><span>•</span><span>Dapat dicari dan disalin</span></div>
      </header>

      {access === "loading" && <div className="strategy-state">Memeriksa hak akses akun...</div>}
      {access === "denied" && <div className="strategy-state strategy-state-error"><strong>Hak akses belum tersedia.</strong><p>Tool ini hanya dapat dibuka setelah Admin memberikan hak akses kepada akun Anda.</p><Link href="/">Kembali ke Dashboard</Link></div>}
      {access === "granted" && <>
        <section className="strategy-controls">
          <label className="strategy-search"><span aria-hidden="true">⌕</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Cari strategi atau kata kunci..." /></label>
          <select value={category} onChange={(event) => setCategory(event.target.value)} aria-label="Filter kategori">
            {categories.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
          <button type="button" onClick={() => window.print()} className="strategy-print">Cetak / Simpan PDF</button>
        </section>
        <div className="strategy-result-count">Menampilkan <strong>{filtered.length}</strong> dari {strategies.length} strategi</div>
        <section className="strategy-list">
          {filtered.map((item) => <article className="strategy-card" key={item.id}>
            <div className="strategy-card-top"><span className="strategy-number">{String(item.id).padStart(2,"0")}</span><span className="strategy-category">{item.category}</span></div>
            <h2>{item.title}</h2>
            <p>{item.detail}</p>
            <button type="button" onClick={() => void copyStrategy(item)}>{copiedId === item.id ? "Tersalin" : "Salin strategi"}</button>
          </article>)}
          {filtered.length === 0 && <div className="strategy-state">Tidak ada strategi yang cocok. Coba kata kunci atau kategori lain.</div>}
        </section>
        <p className="strategy-footnote">Gunakan contoh sebagai inspirasi, lalu sesuaikan dengan jenis usaha, karakter pelanggan, anggaran, dan kapasitas operasional Anda. Tidak semua strategi harus dijalankan sekaligus.</p>
      </>}
    </main>
  );
}
