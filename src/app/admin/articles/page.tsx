
"use client";

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import RichTextEditor from "./RichTextEditor";
import "./articles.css";

type Article = {
  id: string;
  imageUrl: string | null;
  imageAlt: string | null;
  title: string;
  slug: string;
  content: string;
  category: string;
  seoTitle: string | null;
  metaDescription: string | null;
  focusKeyword: string | null;
  secondaryKeywords: string | null;
  tags: string | null;
  socialHashtags: string | null;
  socialCaption: string | null;
  sources: string | null;
  internalLinks: string | null;
  publishedAt: string;
  createdAt: string;
  updatedAt: string;
};

type Pagination = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

type ArticleForm = {
  imageUrl: string;
  imageAlt: string;
  title: string;
  slug: string;
  content: string;
  category: string;
  seoTitle: string;
  metaDescription: string;
  focusKeyword: string;
  secondaryKeywords: string;
  tags: string;
  socialHashtags: string;
  socialCaption: string;
  sources: string;
  internalLinks: string;
  publishedAt: string;
};

const emptyForm: ArticleForm = {
  imageUrl: "",
  imageAlt: "",
  title: "",
  slug: "",
  content: "",
  category: "EDUKASI",
  seoTitle: "",
  metaDescription: "",
  focusKeyword: "",
  secondaryKeywords: "",
  tags: "",
  socialHashtags: "",
  socialCaption: "",
  sources: "",
  internalLinks: "",
  publishedAt: new Date().toISOString().slice(0, 16),
};

const categoryOptions = [
  { value: "PASAR_SAHAM", label: "Pasar Saham" },
  { value: "HARGA_SEMBAKO", label: "Harga Sembako" },
  { value: "RESEP_MASAKAN", label: "Resep Masakan" },
  { value: "EDUKASI", label: "Edukasi" },
  { value: "DUNIA_USAHA", label: "Dunia Usaha" },
];

function toDateTimeLocal(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  const local = new Date(
    date.getTime() - date.getTimezoneOffset() * 60_000
  );

  return local.toISOString().slice(0, 16);
}

function makeSlug(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 250);
}

export default function AdminArticlesPage() {
  const [articles, setArticles] = useState<Article[]>([]);
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 1,
  });

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [selectedArticle, setSelectedArticle] = useState<Article | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ArticleForm>(emptyForm);
  const [slugTouched, setSlugTouched] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadArticles = useCallback(
    async (page: number, query: string) => {
      setLoading(true);
      setError("");

      try {
        const params = new URLSearchParams({
          page: String(page),
          limit: "10",
          search: query,
        });

        const response = await fetch(
          `/api/admin/articles?${params.toString()}`,
          { credentials: "same-origin", cache: "no-store" }
        );

        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(result.message || "Gagal memuat artikel.");
        }

        setArticles(result.data);
        setPagination(result.pagination);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    void loadArticles(1, "");
  }, [loadArticles]);

  function openCreateForm() {
    setError("");
    setNotice("");
    setEditingId(null);
    setForm({
      ...emptyForm,
      publishedAt: toDateTimeLocal(new Date().toISOString()),
    });
    setSlugTouched(false);
    setFormOpen(true);
  }

  function openEditForm(article: Article) {
    setError("");
    setNotice("");
    setEditingId(article.id);

    setForm({
      imageUrl: article.imageUrl ?? "",
      imageAlt: article.imageAlt ?? "",
      title: article.title,
      slug: article.slug,
      content: article.content,
      category: article.category,
      seoTitle: article.seoTitle ?? "",
      metaDescription: article.metaDescription ?? "",
      focusKeyword: article.focusKeyword ?? "",
      secondaryKeywords: article.secondaryKeywords ?? "",
      tags: article.tags ?? "",
      socialHashtags: article.socialHashtags ?? "",
      socialCaption: article.socialCaption ?? "",
      sources: article.sources ?? "",
      internalLinks: article.internalLinks ?? "",
      publishedAt: toDateTimeLocal(article.publishedAt),
    });

    setSlugTouched(true);
    setSelectedArticle(null);
    setFormOpen(true);
  }

  function updateTitle(value: string) {
    setForm((current) => ({
      ...current,
      title: value,
      ...(!slugTouched ? { slug: makeSlug(value) } : {}),
      ...(!current.seoTitle.trim() ? { seoTitle: value } : {}),
    }));
  }

  async function handleSearch(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const query = searchInput.trim();
    setSearch(query);
    setNotice("");

    await loadArticles(1, query);
  }

  async function changePage(nextPage: number) {
    if (
      loading ||
      nextPage < 1 ||
      nextPage > pagination.totalPages
    ) {
      return;
    }

    await loadArticles(nextPage, search);
  }

  async function saveArticle(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (saving) return;

    const plainContent = form.content
      .replace(/<[^>]*>/g, " ")
      .replace(/&nbsp;/gi, " ")
      .trim();

    if (!plainContent) {
      setError("Isi artikel wajib diisi. Silakan tulis konten terlebih dahulu.");
      return;
    }

    setSaving(true);
    setError("");
    setNotice("");

    try {
      const payload = {
        ...(editingId ? { id: editingId } : {}),
        imageUrl: form.imageUrl.trim(),
        imageAlt: form.imageAlt.trim(),
        title: form.title.trim(),
        slug: makeSlug(form.slug),
        content: form.content.trim(),
        category: form.category,
        seoTitle: form.seoTitle.trim(),
        metaDescription: form.metaDescription.trim(),
        focusKeyword: form.focusKeyword.trim(),
        secondaryKeywords: form.secondaryKeywords.trim(),
        tags: form.tags.trim(),
        socialHashtags: form.socialHashtags.trim(),
        socialCaption: form.socialCaption.trim(),
        sources: form.sources.trim(),
        internalLinks: form.internalLinks.trim(),
        publishedAt: form.publishedAt
          ? new Date(form.publishedAt).toISOString()
          : "",
      };

      const response = await fetch("/api/admin/articles", {
        method: editingId ? "PATCH" : "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Artikel gagal disimpan.");
      }

      setFormOpen(false);
      setEditingId(null);
      setNotice(result.message || "Artikel berhasil disimpan.");

      const targetPage = editingId ? pagination.page : 1;
      await loadArticles(targetPage, search);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Terjadi kesalahan saat menyimpan."
      );
    } finally {
      setSaving(false);
    }
  }

  async function deleteArticle(article: Article) {
    const confirmed = window.confirm(
      `Hapus artikel "${article.title}" secara permanen?\n\nTindakan ini tidak dapat dibatalkan.`
    );

    if (!confirmed) return;

    setDeletingId(article.id);
    setError("");
    setNotice("");

    try {
      const response = await fetch("/api/admin/articles", {
        method: "DELETE",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: article.id }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Artikel gagal dihapus.");
      }

      setSelectedArticle(null);
      setNotice(result.message || "Artikel berhasil dihapus.");

      const nextTotal = Math.max(0, pagination.total - 1);
      const nextTotalPages = Math.max(
        1,
        Math.ceil(nextTotal / pagination.limit)
      );

      await loadArticles(Math.min(pagination.page, nextTotalPages), search);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal menghapus artikel."
      );
    } finally {
      setDeletingId(null);
    }
  }

  function formatDate(value: string) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "-";

    return new Intl.DateTimeFormat("id-ID", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(date);
  }

  function updateField<K extends keyof ArticleForm>(
    field: K,
    value: ArticleForm[K]
  ) {
    setForm((current) => ({
      ...current,
      [field]: value,
    }));
  }

  return (
    <section className="article-admin">
      <div className="article-admin-heading">
        <div>
          <div className="article-admin-eyebrow">MODERASI KONTEN</div>
          <h1>Manajemen Artikel</h1>
          <p>Kelola, periksa, tambah, edit, dan hapus artikel website.</p>
        </div>

        <div className="article-admin-heading-actions">
          <button
            type="button"
            className="article-admin-primary"
            onClick={openCreateForm}
          >
            + Tambah Artikel
          </button>

          <button
            type="button"
            className="article-admin-refresh"
            onClick={() => void loadArticles(pagination.page, search)}
            disabled={loading}
          >
            {loading ? "Memuat..." : "Muat Ulang"}
          </button>
        </div>
      </div>

      <div className="article-admin-stats">
        <div className="article-admin-stat">
          <span>Total artikel ditemukan</span>
          <strong>{pagination.total.toLocaleString("id-ID")}</strong>
        </div>

        <div className="article-admin-stat">
          <span>Halaman</span>
          <strong>
            {pagination.page} / {pagination.totalPages}
          </strong>
        </div>
      </div>

      <div className="article-admin-card">
        <form className="article-admin-search" onSubmit={handleSearch}>
          <input
            type="search"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Cari judul, slug, atau isi artikel..."
            aria-label="Cari artikel"
            maxLength={150}
          />

          <button type="submit" disabled={loading}>
            Cari Artikel
          </button>

          {search !== "" && (
            <button
              type="button"
              className="article-admin-reset"
              onClick={() => {
                setSearchInput("");
                setSearch("");
                setNotice("");
                void loadArticles(1, "");
              }}
            >
              Reset
            </button>
          )}
        </form>

        {error && (
          <div
            className="article-admin-alert article-admin-alert-error"
            role="alert"
          >
            {error}
          </div>
        )}

        {notice && (
          <div
            className="article-admin-alert article-admin-alert-success"
            role="status"
          >
            {notice}
          </div>
        )}

        <div className="article-admin-table-wrap">
          <table className="article-admin-table">
            <thead>
              <tr>
                <th>Artikel</th>
                <th>Kategori</th>
                <th>Tanggal dibuat</th>
                <th>Tindakan</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={4} className="article-admin-empty">
                    Memuat artikel...
                  </td>
                </tr>
              ) : articles.length === 0 ? (
                <tr>
                  <td colSpan={4} className="article-admin-empty">
                    {search
                      ? "Tidak ada artikel yang cocok."
                      : "Belum ada artikel."}
                  </td>
                </tr>
              ) : (
                articles.map((article) => (
                  <tr key={article.id}>
                    <td>
                      <div className="article-admin-title">
                        {article.title}
                      </div>
                      <div className="article-admin-slug">
                        /{article.slug}
                      </div>
                    </td>

                    <td>
                      <span className="article-admin-category">
                        {article.category.replaceAll("_", " ")}
                      </span>
                    </td>

                    <td className="article-admin-date">
                      {formatDate(article.createdAt)}
                    </td>

                    <td>
                      <div className="article-admin-actions">
                        <button
                          type="button"
                          className="article-admin-view"
                          onClick={() => setSelectedArticle(article)}
                        >
                          Detail
                        </button>

                        <button
                          type="button"
                          className="article-admin-edit"
                          onClick={() => openEditForm(article)}
                          disabled={deletingId !== null}
                        >
                          Edit
                        </button>

                        <button
                          type="button"
                          className="article-admin-delete"
                          onClick={() => void deleteArticle(article)}
                          disabled={deletingId !== null}
                        >
                          {deletingId === article.id
                            ? "Menghapus..."
                            : "Hapus"}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="article-admin-pagination">
          <span>
            Menampilkan {articles.length} dari{" "}
            {pagination.total.toLocaleString("id-ID")} artikel
          </span>

          <div className="article-admin-page-buttons">
            <button
              type="button"
              onClick={() => void changePage(pagination.page - 1)}
              disabled={loading || pagination.page <= 1}
            >
              Sebelumnya
            </button>

            <span>
              {pagination.page} / {pagination.totalPages}
            </span>

            <button
              type="button"
              onClick={() => void changePage(pagination.page + 1)}
              disabled={
                loading || pagination.page >= pagination.totalPages
              }
            >
              Berikutnya
            </button>
          </div>
        </div>
      </div>

      {selectedArticle && (
        <div
          className="article-admin-modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setSelectedArticle(null);
            }
          }}
        >
          <section
            className="article-admin-modal"
            role="dialog"
            aria-modal="true"
          >
            <div className="article-admin-modal-header">
              <div>
                <span className="article-admin-eyebrow">DETAIL KONTEN</span>
                <h2>Detail Artikel</h2>
              </div>

              <button
                type="button"
                className="article-admin-modal-close"
                onClick={() => setSelectedArticle(null)}
                aria-label="Tutup detail"
              >
                ×
              </button>
            </div>

            <div className="article-admin-modal-body">
              <h3>{selectedArticle.title}</h3>

              <p className="article-admin-modal-meta">
                Kategori: {selectedArticle.category.replaceAll("_", " ")}
              </p>

              <p className="article-admin-modal-meta">
                Slug: {selectedArticle.slug}
              </p>

              <p className="article-admin-modal-meta">
                Publikasi: {formatDate(selectedArticle.publishedAt)}
              </p>

              {selectedArticle.seoTitle && (
                <p className="article-admin-modal-meta">
                  SEO Title: {selectedArticle.seoTitle}
                </p>
              )}

              {selectedArticle.metaDescription && (
                <p className="article-admin-modal-meta">
                  Meta Description: {selectedArticle.metaDescription}
                </p>
              )}

              {selectedArticle.focusKeyword && (
                <p className="article-admin-modal-meta">
                  Focus Keyword: {selectedArticle.focusKeyword}
                </p>
              )}

              <div className="article-admin-content-preview">
                {selectedArticle.content}
              </div>
            </div>

            <div className="article-admin-modal-footer">
              <button
                type="button"
                className="article-admin-reset"
                onClick={() => setSelectedArticle(null)}
              >
                Tutup
              </button>

              <button
                type="button"
                className="article-admin-edit"
                onClick={() => openEditForm(selectedArticle)}
              >
                Edit Artikel
              </button>

              <button
                type="button"
                className="article-admin-delete"
                disabled={deletingId !== null}
                onClick={() => void deleteArticle(selectedArticle)}
              >
                Hapus Artikel
              </button>
            </div>
          </section>
        </div>
      )}

      {formOpen && (
        <div
          className="article-admin-modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !saving) {
              setFormOpen(false);
            }
          }}
        >
          <section
            className="article-admin-modal article-admin-form-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="article-form-title"
          >
            <div className="article-admin-modal-header">
              <div>
                <span className="article-admin-eyebrow">KONTEN WEBSITE</span>
                <h2 id="article-form-title">
                  {editingId ? "Edit Artikel" : "Tambah Artikel"}
                </h2>
              </div>

              <button
                type="button"
                className="article-admin-modal-close"
                onClick={() => setFormOpen(false)}
                disabled={saving}
                aria-label="Tutup formulir"
              >
                ×
              </button>
            </div>

            <form onSubmit={saveArticle}>
              <div className="article-admin-form-body">
                {error && (
                  <div
                    className="article-admin-alert article-admin-alert-error"
                    role="alert"
                  >
                    {error}
                  </div>
                )}

                <label className="article-admin-field">
                  <span>
                    Judul Artikel <b>*</b>
                  </span>

                  <input
                    required
                    maxLength={250}
                    value={form.title}
                    onChange={(event) => updateTitle(event.target.value)}
                    placeholder="Contoh: Cara Memulai Usaha dari Nol"
                  />
                </label>

                <label className="article-admin-field">
                  <span>
                    Slug URL <b>*</b>
                  </span>

                  <input
                    required
                    maxLength={250}
                    value={form.slug}
                    onChange={(event) => {
                      setSlugTouched(true);
                      updateField("slug", makeSlug(event.target.value));
                    }}
                    placeholder="cara-memulai-usaha-dari-nol"
                  />

                  <small>
                    Dipakai pada alamat URL artikel; gunakan huruf kecil,
                    angka, dan tanda hubung.
                  </small>
                </label>

                <label className="article-admin-field">
                  <span>
                    Kategori <b>*</b>
                  </span>

                  <select
                    required
                    value={form.category}
                    onChange={(event) =>
                      updateField("category", event.target.value)
                    }
                  >
                    {categoryOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="article-admin-field">
                  <span>URL Gambar Artikel</span>

                  <input
                    type="url"
                    maxLength={2048}
                    value={form.imageUrl}
                    onChange={(event) =>
                      updateField("imageUrl", event.target.value)
                    }
                    placeholder="https://contoh.com/gambar-artikel.webp"
                  />

                  <small>
                    Masukkan URL gambar eksternal yang dapat diakses publik.
                    Gambar tidak diunggah ke Supabase Storage.
                  </small>
                </label>

                {form.imageUrl.trim() && (
                  <div style={{ marginBottom: 20 }}>
                    <span
                      style={{
                        display: "block",
                        fontSize: 13,
                        fontWeight: 600,
                        marginBottom: 8,
                      }}
                    >
                      Pratinjau Gambar
                    </span>

                    <Image
                      src={form.imageUrl.trim()}
                      alt={form.imageAlt || "Pratinjau gambar artikel"}
                      width={840}
                      height={480}
                      unoptimized
                      referrerPolicy="no-referrer"
                      onError={(event) => {
                        event.currentTarget.style.display = "none";
                      }}
                      onLoad={(event) => {
                        event.currentTarget.style.display = "block";
                      }}
                      style={{
                        display: "block",
                        width: "100%",
                        maxWidth: 420,
                        maxHeight: 240,
                        objectFit: "cover",
                        borderRadius: 12,
                        border: "1px solid #e2e8e5",
                      }}
                    />
                  </div>
                )}

                <label className="article-admin-field">
                  <span>Alt Text Gambar</span>

                  <input
                    maxLength={500}
                    value={form.imageAlt}
                    onChange={(event) =>
                      updateField("imageAlt", event.target.value)
                    }
                    placeholder="Deskripsi gambar untuk mesin pencari dan aksesibilitas"
                  />

                  <small>
                    Jelaskan isi gambar secara singkat dan relevan dengan artikel.
                  </small>
                </label>

                <label className="article-admin-field">
                  <span>
                    Tanggal dan Waktu Publikasi <b>*</b>
                  </span>

                  <input
                    type="datetime-local"
                    required
                    value={form.publishedAt}
                    onChange={(event) =>
                      updateField("publishedAt", event.target.value)
                    }
                  />
                </label>

                <div className="article-admin-field">
                  <span>
                    Isi Artikel <b>*</b>
                  </span>

                  <RichTextEditor
                    value={form.content}
                    onChange={(value) => updateField("content", value)}
                    disabled={saving}
                  />

                  <small>
                    Gunakan toolbar untuk membuat heading, teks tebal,
                    daftar, kutipan, tautan, dan menyisipkan gambar melalui URL.
                  </small>
                </div>

                <div
                  style={{
                    borderTop: "1px solid #e2e8f0",
                    margin: "24px 0 18px",
                    paddingTop: 22,
                  }}
                >
                  <div style={{ marginBottom: 18 }}>
                    <h3 style={{ margin: "0 0 6px", fontSize: 18 }}>
                      Pengaturan SEO
                    </h3>
                    <p style={{ margin: 0, fontSize: 13, color: "#64748b" }}>
                      Optimalkan judul, deskripsi, kata kunci, dan tautan artikel.
                      Field SEO dapat dikosongkan jika belum diperlukan.
                    </p>
                  </div>

                  <label className="article-admin-field">
                    <span>SEO Title</span>

                    <input
                      maxLength={250}
                      value={form.seoTitle}
                      onChange={(event) =>
                        updateField("seoTitle", event.target.value)
                      }
                      placeholder="Judul yang ditampilkan pada hasil pencarian"
                    />

                    <small>
                      {form.seoTitle.length}/250 karakter. Disarankan sekitar
                      50–60 karakter.
                    </small>
                  </label>

                  <label className="article-admin-field">
                    <span>Meta Description</span>

                    <textarea
                      maxLength={500}
                      rows={3}
                      value={form.metaDescription}
                      onChange={(event) =>
                        updateField("metaDescription", event.target.value)
                      }
                      placeholder="Ringkasan artikel yang menarik dan relevan untuk hasil pencarian."
                      style={{
                        width: "100%",
                        padding: "12px 14px",
                        border: "1px solid #d1d5db",
                        borderRadius: 8,
                        font: "inherit",
                        resize: "vertical",
                        boxSizing: "border-box",
                      }}
                    />

                    <small>
                      {form.metaDescription.length}/500 karakter. Disarankan
                      sekitar 140–160 karakter.
                    </small>
                  </label>

                  <label className="article-admin-field">
                    <span>Focus Keyword</span>

                    <input
                      maxLength={250}
                      value={form.focusKeyword}
                      onChange={(event) =>
                        updateField("focusKeyword", event.target.value)
                      }
                      placeholder="Contoh: cara memulai bisnis"
                    />

                    <small>
                      Kata kunci utama yang paling menggambarkan topik artikel.
                    </small>
                  </label>

                  <label className="article-admin-field">
                    <span>Secondary Keywords</span>

                    <textarea
                      maxLength={2000}
                      rows={3}
                      value={form.secondaryKeywords}
                      onChange={(event) =>
                        updateField("secondaryKeywords", event.target.value)
                      }
                      placeholder="Pisahkan kata kunci tambahan dengan koma."
                      style={{
                        width: "100%",
                        padding: "12px 14px",
                        border: "1px solid #d1d5db",
                        borderRadius: 8,
                        font: "inherit",
                        resize: "vertical",
                        boxSizing: "border-box",
                      }}
                    />
                  </label>

                  <label className="article-admin-field">
                    <span>Tags Artikel</span>

                    <textarea
                      maxLength={2000}
                      rows={2}
                      value={form.tags}
                      onChange={(event) =>
                        updateField("tags", event.target.value)
                      }
                      placeholder="Contoh: bisnis, UMKM, pemasaran digital"
                      style={{
                        width: "100%",
                        padding: "12px 14px",
                        border: "1px solid #d1d5db",
                        borderRadius: 8,
                        font: "inherit",
                        resize: "vertical",
                        boxSizing: "border-box",
                      }}
                    />
                  </label>

                  <label className="article-admin-field">
                    <span>Sumber dan Referensi</span>

                    <textarea
                      maxLength={10000}
                      rows={4}
                      value={form.sources}
                      onChange={(event) =>
                        updateField("sources", event.target.value)
                      }
                      placeholder={"Cantumkan sumber dan URL referensi.\nContoh: BPS - https://www.bps.go.id"}
                      style={{
                        width: "100%",
                        padding: "12px 14px",
                        border: "1px solid #d1d5db",
                        borderRadius: 8,
                        font: "inherit",
                        resize: "vertical",
                        boxSizing: "border-box",
                      }}
                    />

                    <small>
                      Simpan sumber yang digunakan untuk menyusun artikel agar
                      mudah diperiksa dan diperbarui.
                    </small>
                  </label>

                  <label className="article-admin-field">
                    <span>Internal Links</span>

                    <textarea
                      maxLength={5000}
                      rows={3}
                      value={form.internalLinks}
                      onChange={(event) =>
                        updateField("internalLinks", event.target.value)
                      }
                      placeholder={"/artikel/panduan-umkm\n/artikel/strategi-pemasaran"}
                      style={{
                        width: "100%",
                        padding: "12px 14px",
                        border: "1px solid #d1d5db",
                        borderRadius: 8,
                        font: "inherit",
                        resize: "vertical",
                        boxSizing: "border-box",
                      }}
                    />

                    <small>
                      Catat URL artikel internal yang relevan untuk rekomendasi
                      tautan silang.
                    </small>
                  </label>
                </div>

                <div
                  style={{
                    borderTop: "1px solid #e2e8f0",
                    margin: "24px 0 18px",
                    paddingTop: 22,
                  }}
                >
                  <h3 style={{ margin: "0 0 6px", fontSize: 18 }}>
                    Persiapan Media Sosial
                  </h3>

                  <p style={{ margin: "0 0 18px", fontSize: 13, color: "#64748b" }}>
                    Simpan caption dan hashtag untuk digunakan nanti.
                    Bagian ini belum mengirim konten ke media sosial.
                  </p>

                  <label className="article-admin-field">
                    <span>Social Caption</span>

                    <textarea
                      maxLength={5000}
                      rows={4}
                      value={form.socialCaption}
                      onChange={(event) =>
                        updateField("socialCaption", event.target.value)
                      }
                      placeholder="Tulis caption yang nantinya dapat digunakan untuk membagikan artikel."
                      style={{
                        width: "100%",
                        padding: "12px 14px",
                        border: "1px solid #d1d5db",
                        borderRadius: 8,
                        font: "inherit",
                        resize: "vertical",
                        boxSizing: "border-box",
                      }}
                    />
                  </label>

                  <label className="article-admin-field">
                    <span>Hashtags</span>

                    <input
                      maxLength={2000}
                      value={form.socialHashtags}
                      onChange={(event) =>
                        updateField("socialHashtags", event.target.value)
                      }
                      placeholder="#IdeBisnisPro #Bisnis #UMKM"
                    />
                  </label>
                </div>
              </div>

              <div className="article-admin-modal-footer">
                <button
                  type="button"
                  className="article-admin-reset"
                  disabled={saving}
                  onClick={() => setFormOpen(false)}
                >
                  Batal
                </button>

                <button
                  type="submit"
                  className="article-admin-primary"
                  disabled={saving}
                >
                  {saving
                    ? "Menyimpan..."
                    : editingId
                      ? "Simpan Perubahan"
                      : "Simpan Artikel"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </section>
  );
}
