"use client";

import { useCallback, useEffect, useState } from "react";
import "./news.css";

type News = {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  category: string;
  imageUrl: string | null;
  imageAlt: string | null;
  status: "DRAFT" | "PUBLISHED";
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

type NewsForm = {
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  category: string;
  imageUrl: string;
  imageAlt: string;
  status: "DRAFT" | "PUBLISHED";
  publishedAt: string;
};

type Pagination = { page: number; limit: number; total: number; totalPages: number };
type Stats = { total: number; drafts: number; published: number };

const categories = [
  { value: "PASAR_SAHAM", label: "Pasar Saham" },
  { value: "HARGA_SEMBAKO", label: "Harga Sembako" },
  { value: "RESEP_MASAKAN", label: "Resep Masakan" },
  { value: "EDUKASI", label: "Edukasi" },
  { value: "DUNIA_USAHA", label: "Dunia Usaha" },
];

function makeSlug(value: string) {
  return value.toLowerCase().normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 250);
}

function localDateTime(value?: string | null) {
  const date = value ? new Date(value) : new Date();
  if (Number.isNaN(date.getTime())) return "";
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
    .toISOString().slice(0, 16);
}

function safeHtmlFromText(value: string) {
  return value.split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean)
    .map((paragraph) => "<p>" + paragraph
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/\n/g, "<br>") + "</p>")
    .join("");
}

const emptyForm: NewsForm = {
  title: "",
  slug: "",
  excerpt: "",
  content: "",
  category: "DUNIA_USAHA",
  imageUrl: "",
  imageAlt: "",
  status: "DRAFT",
  publishedAt: localDateTime(),
};

export default function AdminNewsPage() {
  const [news, setNews] = useState<News[]>([]);
  const [pagination, setPagination] = useState<Pagination>({
    page: 1, limit: 10, total: 0, totalPages: 1,
  });
  const [stats, setStats] = useState<Stats>({ total: 0, drafts: 0, published: 0 });
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [slugTouched, setSlugTouched] = useState(false);
  const [form, setForm] = useState<NewsForm>(emptyForm);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadNews = useCallback(async (page: number, query: string, status: string) => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({
        page: String(page), limit: "10", search: query,
        ...(status !== "ALL" ? { status } : {}),
      });
      const response = await fetch("/api/admin/news?" + params.toString(), {
        credentials: "same-origin", cache: "no-store",
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || "Gagal memuat berita.");
      setNews(result.data);
      setPagination(result.pagination);
      setStats(result.stats);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan saat memuat berita.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadNews(1, "", "ALL"); }, [loadNews]);

  function openCreate() {
    setEditingId(null);
    setSlugTouched(false);
    setForm({ ...emptyForm, publishedAt: localDateTime() });
    setError("");
    setNotice("");
    setFormOpen(true);
  }

  function openEdit(item: News) {
    setEditingId(item.id);
    setSlugTouched(true);
    setForm({
      title: item.title, slug: item.slug, excerpt: item.excerpt,
      content: item.content.replace(/<br\s*\/?\s*>/gi, "\n").replace(/<\/p>\s*<p>/gi, "\n\n").replace(/<[^>]+>/g, ""),
      category: item.category, imageUrl: item.imageUrl ?? "",
      imageAlt: item.imageAlt ?? "", status: item.status,
      publishedAt: localDateTime(item.publishedAt),
    });
    setError("");
    setNotice("");
    setFormOpen(true);
  }

  function updateTitle(value: string) {
    setForm((current) => ({
      ...current,
      title: value,
      ...(!slugTouched ? { slug: makeSlug(value) } : {}),
    }));
  }

  async function submitForm(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const payload = {
        ...(editingId ? { id: editingId } : {}),
        title: form.title.trim(),
        slug: makeSlug(form.slug),
        excerpt: form.excerpt.trim(),
        content: safeHtmlFromText(form.content),
        category: form.category,
        imageUrl: form.imageUrl.trim(),
        imageAlt: form.imageAlt.trim(),
        status: form.status,
        publishedAt: form.status === "PUBLISHED" && form.publishedAt
          ? new Date(form.publishedAt).toISOString() : null,
      };
      const response = await fetch("/api/admin/news", {
        method: editingId ? "PATCH" : "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || "Berita gagal disimpan.");
      setFormOpen(false);
      setNotice(result.message || "Berita berhasil disimpan.");
      await loadNews(editingId ? pagination.page : 1, search, statusFilter);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan saat menyimpan berita.");
    } finally {
      setSaving(false);
    }
  }

  async function deleteNews(item: News) {
    if (!window.confirm('Hapus berita "' + item.title + '" secara permanen?')) return;
    setDeletingId(item.id);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/admin/news", {
        method: "DELETE", credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: item.id }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || "Berita gagal dihapus.");
      setNotice(result.message || "Berita berhasil dihapus.");
      const nextTotalPages = Math.max(1, Math.ceil((pagination.total - 1) / pagination.limit));
      await loadNews(Math.min(pagination.page, nextTotalPages), search, statusFilter);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menghapus berita.");
    } finally {
      setDeletingId(null);
    }
  }

  function formatDate(value: string | null) {
    if (!value) return "Belum diterbitkan";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "-";
    return new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short" }).format(date);
  }

  function categoryLabel(value: string) {
    return categories.find((item) => item.value === value)?.label ?? value;
  }

  function changeFilter(value: string) {
    setStatusFilter(value);
    void loadNews(1, search, value);
  }

  return (
    <section className="news-admin">
      <div className="news-admin-heading">
        <div>
          <p className="text-xs font-bold tracking-[0.18em] text-emerald-700">PUBLIKASI KONTEN</p>
          <h1 className="mt-1 text-2xl font-extrabold text-slate-900">Manajemen Berita</h1>
          <p className="mt-1 text-sm text-slate-500">Buat, edit, simpan sebagai draft, dan terbitkan berita untuk halaman Berita Pagi.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={openCreate} className="rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-800">+ Tambah Berita</button>
          <button type="button" onClick={() => void loadNews(pagination.page, search, statusFilter)} disabled={loading} className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50">{loading ? "Memuat..." : "Muat Ulang"}</button>
        </div>
      </div>

      <div className="news-admin-stats">
        <div className="rounded-2xl border border-slate-200 bg-white p-4"><p className="text-sm text-slate-500">Total berita</p><strong className="mt-1 block text-2xl text-slate-900">{stats.total.toLocaleString("id-ID")}</strong></div>
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4"><p className="text-sm text-amber-800">Draft</p><strong className="mt-1 block text-2xl text-amber-900">{stats.drafts.toLocaleString("id-ID")}</strong></div>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4"><p className="text-sm text-emerald-800">Sudah diterbitkan</p><strong className="mt-1 block text-2xl text-emerald-900">{stats.published.toLocaleString("id-ID")}</strong></div>
      </div>

      {notice && <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</div>}
      {error && !formOpen && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}

      <div className="news-admin-card">
        <div className="news-admin-toolbar">
          <form className="news-admin-search" onSubmit={(event) => { event.preventDefault(); setSearch(searchInput.trim()); void loadNews(1, searchInput.trim(), statusFilter); }}>
            <input value={searchInput} onChange={(event) => setSearchInput(event.target.value)} maxLength={150} placeholder="Cari judul atau slug berita..." className="min-w-0 flex-1 rounded-xl border border-slate-200 px-4 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100" />
            <button type="submit" disabled={loading} className="rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">Cari</button>
          </form>
          <select value={statusFilter} onChange={(event) => changeFilter(event.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700">
            <option value="ALL">Semua status</option><option value="DRAFT">Draft</option><option value="PUBLISHED">Diterbitkan</option>
          </select>
        </div>

        <div className="news-admin-list">
          {loading ? <div className="py-12 text-center text-sm text-slate-500">Memuat daftar berita...</div>
            : news.length === 0 ? <div className="py-12 text-center text-sm text-slate-500">Belum ada berita pada filter ini.</div>
            : news.map((item) => (
              <article key={item.id} className="news-admin-item">
                <div className="min-w-0">
                  <div className="mb-1 flex flex-wrap items-center gap-2">
                    <span className={"rounded-full px-2.5 py-1 text-[11px] font-bold " + (item.status === "PUBLISHED" ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800")}>{item.status === "PUBLISHED" ? "DITERBITKAN" : "DRAFT"}</span>
                    <span className="text-xs font-semibold text-emerald-700">{categoryLabel(item.category)}</span>
                  </div>
                  <h2 className="font-bold text-slate-900">{item.title}</h2>
                  <p className="mt-1 break-all text-xs text-slate-400">/{item.slug}</p>
                  <p className="mt-1 line-clamp-2 text-sm text-slate-500">{item.excerpt}</p>
                  <p className="mt-2 text-xs text-slate-400">{item.status === "PUBLISHED" ? "Terbit: " + formatDate(item.publishedAt) : "Diperbarui: " + formatDate(item.updatedAt)}</p>
                </div>
                <div className="flex shrink-0 gap-2">
                  <button type="button" onClick={() => openEdit(item)} className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">Edit</button>
                  {item.status === "PUBLISHED" && <a href={"/?news=" + encodeURIComponent(item.slug)} target="_blank" rel="noreferrer" className="rounded-lg border border-emerald-200 px-3 py-2 text-sm font-semibold text-emerald-700 hover:bg-emerald-50">Lihat</a>}
                  <button type="button" onClick={() => void deleteNews(item)} disabled={deletingId === item.id} className="rounded-lg border border-red-200 px-3 py-2 text-sm font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50">{deletingId === item.id ? "..." : "Hapus"}</button>
                </div>
              </article>
            ))}
        </div>

        <div className="mt-5 flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-slate-500">Menampilkan {news.length} dari {pagination.total} berita · Halaman {pagination.page}/{pagination.totalPages}</p>
          <div className="flex gap-2">
            <button type="button" onClick={() => void loadNews(pagination.page - 1, search, statusFilter)} disabled={loading || pagination.page <= 1} className="rounded-lg border border-slate-200 px-3 py-2 text-sm disabled:opacity-40">Sebelumnya</button>
            <button type="button" onClick={() => void loadNews(pagination.page + 1, search, statusFilter)} disabled={loading || pagination.page >= pagination.totalPages} className="rounded-lg border border-slate-200 px-3 py-2 text-sm disabled:opacity-40">Berikutnya</button>
          </div>
        </div>
      </div>

      {formOpen && (
        <div className="news-admin-modal-backdrop">
          <form onSubmit={submitForm} className="news-admin-modal">
            <div className="news-admin-modal-header">
              <div><p className="text-xs font-bold tracking-wider text-emerald-700">BERITA PAGI</p><h2 className="text-xl font-extrabold text-slate-900">{editingId ? "Edit Berita" : "Tambah Berita"}</h2></div>
              <button type="button" onClick={() => setFormOpen(false)} className="rounded-lg px-3 py-2 text-slate-500 hover:bg-slate-100">✕</button>
            </div>
            <div className="news-admin-form-grid">
              <label className="space-y-1 text-sm font-semibold text-slate-700 md:col-span-2">Judul berita
                <input required maxLength={250} value={form.title} onChange={(event) => updateTitle(event.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 font-normal outline-none focus:border-emerald-500" placeholder="Masukkan judul berita" />
              </label>
              <label className="space-y-1 text-sm font-semibold text-slate-700">Slug
                <input required maxLength={250} value={form.slug} onChange={(event) => { setSlugTouched(true); setForm((current) => ({ ...current, slug: event.target.value })); }} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 font-normal outline-none focus:border-emerald-500" placeholder="judul-berita" />
              </label>
              <label className="space-y-1 text-sm font-semibold text-slate-700">Kategori
                <select value={form.category} onChange={(event) => setForm((current) => ({ ...current, category: event.target.value }))} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 font-normal">
                  {categories.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
                </select>
              </label>
              <label className="space-y-1 text-sm font-semibold text-slate-700 md:col-span-2">Ringkasan berita
                <textarea required rows={3} maxLength={500} value={form.excerpt} onChange={(event) => setForm((current) => ({ ...current, excerpt: event.target.value }))} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 font-normal outline-none focus:border-emerald-500" placeholder="Ringkasan singkat yang tampil di headline dan kartu berita." />
                <span className="text-xs font-normal text-slate-400">{form.excerpt.length}/500 karakter</span>
              </label>
              <label className="space-y-1 text-sm font-semibold text-slate-700 md:col-span-2">Isi berita
                <textarea required rows={12} value={form.content} onChange={(event) => setForm((current) => ({ ...current, content: event.target.value }))} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 font-normal leading-7 outline-none focus:border-emerald-500" placeholder="Tulis isi berita. Pisahkan paragraf dengan satu baris kosong." />
              </label>
              <label className="space-y-1 text-sm font-semibold text-slate-700 md:col-span-2">URL gambar (opsional)
                <input type="url" maxLength={2048} value={form.imageUrl} onChange={(event) => setForm((current) => ({ ...current, imageUrl: event.target.value }))} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 font-normal outline-none focus:border-emerald-500" placeholder="https://..." />
              </label>
              <label className="space-y-1 text-sm font-semibold text-slate-700">Alt text gambar
                <input maxLength={500} value={form.imageAlt} onChange={(event) => setForm((current) => ({ ...current, imageAlt: event.target.value }))} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 font-normal outline-none focus:border-emerald-500" placeholder="Deskripsi gambar" />
              </label>
              <label className="space-y-1 text-sm font-semibold text-slate-700">Status publikasi
                <select value={form.status} onChange={(event) => setForm((current) => ({ ...current, status: event.target.value as NewsForm["status"] }))} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 font-normal">
                  <option value="DRAFT">Simpan sebagai Draft</option><option value="PUBLISHED">Terbitkan</option>
                </select>
              </label>
              {form.status === "PUBLISHED" && <label className="space-y-1 text-sm font-semibold text-slate-700 md:col-span-2">Tanggal dan waktu terbit
                <input type="datetime-local" value={form.publishedAt} onChange={(event) => setForm((current) => ({ ...current, publishedAt: event.target.value }))} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 font-normal" />
                <span className="text-xs font-normal text-slate-400">Berita terjadwal hanya tampil setelah waktu publikasinya tiba.</span>
              </label>}
            </div>
            {error && <div role="alert" className="mx-5 mb-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
            <div className="news-admin-modal-footer">
              <button type="button" onClick={() => setFormOpen(false)} className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700">Batal</button>
              <button type="submit" disabled={saving} className="rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-800 disabled:opacity-50">{saving ? "Menyimpan..." : form.status === "PUBLISHED" ? "Simpan & Terbitkan" : "Simpan Draft"}</button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
