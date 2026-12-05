
"use client";

import { useCallback, useEffect, useState } from "react";

type EbookCategory = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  parentId: string | null;
  parent: { id: string; name: string; slug: string; isActive: boolean } | null;
  childCount: number;
  sortOrder: number;
  isActive: boolean;
  ebookCount: number;
  createdAt: string;
  updatedAt: string;
};

type Pagination = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

type CategoryForm = {
  name: string;
  slug: string;
  description: string;
  parentId: string;
  sortOrder: string;
  isActive: boolean;
};

const emptyForm: CategoryForm = {
  name: "",
  slug: "",
  description: "",
  parentId: "",
  sortOrder: "0",
  isActive: true,
};

function makeSlug(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function formatDate(value: string) {
  return new Date(value).toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export default function EbookCategoriesPage() {
  const [categories, setCategories] = useState<EbookCategory[]>([]);
  const [parents, setParents] = useState<Array<{ id: string; name: string; slug: string; isActive: boolean }>>([]);
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 1,
  });

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [form, setForm] = useState<CategoryForm>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [actionId, setActionId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadCategories = useCallback(async (page = 1, keyword = search) => {
    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: "10",
      });

      if (keyword.trim()) {
        params.set("search", keyword.trim());
      }

      const response = await fetch(
        `/api/admin/ebook-categories?${params.toString()}`,
        {
          method: "GET",
          credentials: "same-origin",
          cache: "no-store",
        }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Gagal memuat kategori ebook."
        );
      }

      setCategories(result.data);
      setParents(Array.isArray(result.parents) ? result.parents : []);
      setPagination(result.pagination);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Terjadi kesalahan saat memuat kategori."
      );
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    void loadCategories(1, "");
  }, [loadCategories]);

  function startCreate(parentId: string | null = null) {
    setEditingId(null);
    setForm({ ...emptyForm, parentId: parentId || "" });
    setFormOpen(true);
    setError("");
    setNotice("");
  }

  function startEdit(category: EbookCategory) {
    setEditingId(category.id);
    setForm({
      name: category.name,
      slug: category.slug,
      description: category.description || "",
      parentId: category.parentId || "",
      sortOrder: String(category.sortOrder),
      isActive: category.isActive,
    });
    setFormOpen(true);
    setError("");
    setNotice("");
  }

  function closeForm() {
    if (saving) return;
    setFormOpen(false);
    setEditingId(null);
    setForm(emptyForm);
  }

  function updateName(value: string) {
    setForm((current) => ({
      ...current,
      name: value,
      slug: editingId
        ? current.slug
        : makeSlug(value),
    }));
  }

  async function submitForm(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (saving) return;

    setSaving(true);
    setError("");
    setNotice("");

    try {
      const response = await fetch("/api/admin/ebook-categories", {
        method: editingId ? "PATCH" : "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ...(editingId ? { id: editingId } : {}),
          name: form.name.trim(),
          slug: form.slug.trim(),
          description: form.description.trim() || null,
          parentId: form.parentId || null,
          sortOrder: Number(form.sortOrder),
          isActive: form.isActive,
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Kategori gagal disimpan."
        );
      }

      setFormOpen(false);
      setEditingId(null);
      setForm(emptyForm);
      setNotice(result.message || "Kategori berhasil disimpan.");

      await loadCategories(
        editingId ? pagination.page : 1,
        search
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Terjadi kesalahan saat menyimpan kategori."
      );
    } finally {
      setSaving(false);
    }
  }

  async function toggleStatus(category: EbookCategory) {
    const nextStatus = !category.isActive;

    if (
      !window.confirm(
        `Yakin ingin ${nextStatus ? "mengaktifkan" : "menonaktifkan"} kategori "${category.name}"?`
      )
    ) {
      return;
    }

    setActionId(category.id);
    setError("");
    setNotice("");

    try {
      const response = await fetch("/api/admin/ebook-categories", {
        method: "PATCH",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          id: category.id,
          isActive: nextStatus,
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Status kategori gagal diubah."
        );
      }

      setNotice(result.message || "Status kategori berhasil diubah.");
      await loadCategories(pagination.page, search);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Terjadi kesalahan saat mengubah status."
      );
    } finally {
      setActionId(null);
    }
  }

  async function deleteCategory(category: EbookCategory) {
    if (category.ebookCount > 0 || category.childCount > 0) {
      window.alert(
        category.childCount > 0
          ? `Kategori utama "${category.name}" masih memiliki ${category.childCount} subkategori. Pindahkan atau hapus subkategori terlebih dahulu.`
          : `Kategori "${category.name}" masih digunakan oleh ${category.ebookCount} ebook. Pindahkan ebook tersebut ke kategori lain terlebih dahulu.`
      );
      return;
    }

    if (
      !window.confirm(
        `Hapus kategori "${category.name}" secara permanen? Tindakan ini tidak dapat dibatalkan.`
      )
    ) {
      return;
    }

    setActionId(category.id);
    setError("");
    setNotice("");

    try {
      const response = await fetch("/api/admin/ebook-categories", {
        method: "DELETE",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ id: category.id }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Kategori gagal dihapus."
        );
      }

      setNotice(result.message || "Kategori berhasil dihapus.");

      const nextPage =
        categories.length === 1 && pagination.page > 1
          ? pagination.page - 1
          : pagination.page;

      await loadCategories(nextPage, search);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Terjadi kesalahan saat menghapus kategori."
      );
    } finally {
      setActionId(null);
    }
  }

  async function performSearch(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const keyword = searchInput.trim();

    setSearch(keyword);
    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams({
        page: "1",
        limit: "10",
      });

      if (keyword) params.set("search", keyword);

      const response = await fetch(
        `/api/admin/ebook-categories?${params.toString()}`,
        {
          credentials: "same-origin",
          cache: "no-store",
        }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Pencarian kategori gagal."
        );
      }

      setCategories(result.data);
      setPagination(result.pagination);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Terjadi kesalahan saat mencari kategori."
      );
    } finally {
      setLoading(false);
    }
  }

  async function changePage(nextPage: number) {
    if (
      nextPage < 1 ||
      nextPage > pagination.totalPages ||
      loading
    ) {
      return;
    }

    await loadCategories(nextPage, search);
  }

  const activeCount = categories.filter(
    (category) => category.isActive
  ).length;

  const usedCount = categories.filter(
    (category) => category.ebookCount > 0
  ).length;

  return (
    <div className="ec-page">
      <style jsx>{`
        .ec-page {
          width: 100%;
          max-width: 1440px;
          margin: 0 auto;
          color: #172033;
          font-size: 14px;
        }

        .ec-page * {
          box-sizing: border-box;
        }

        .ec-heading {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          gap: 16px;
          margin-bottom: 22px;
        }

        .ec-heading h1 {
          margin: 0 0 7px;
          font-size: 24px;
          font-weight: 800;
          letter-spacing: -0.6px;
        }

        .ec-heading p {
          margin: 0;
          color: #64748b;
          line-height: 1.6;
        }

        .ec-button {
          display: inline-flex;
          justify-content: center;
          align-items: center;
          gap: 7px;
          min-height: 40px;
          padding: 9px 14px;
          border: 1px solid #dbe3ef;
          border-radius: 10px;
          background: #fff;
          color: #334155;
          font-weight: 700;
          cursor: pointer;
          transition: background 0.2s, border-color 0.2s;
        }

        .ec-button:hover {
          background: #f8fafc;
          border-color: #b8c7da;
        }

        .ec-primary {
          border-color: #2563eb;
          background: #2563eb;
          color: #fff;
        }

        .ec-primary:hover {
          border-color: #1d4ed8;
          background: #1d4ed8;
        }

        .ec-button:disabled {
          cursor: not-allowed;
          opacity: 0.55;
        }

        .ec-stats {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 14px;
          margin-bottom: 20px;
        }

        .ec-stat {
          min-width: 0;
          padding: 17px 18px;
          border: 1px solid #e6ebf2;
          border-radius: 14px;
          background: #fff;
        }

        .ec-stat-label {
          color: #64748b;
          font-size: 12px;
          font-weight: 600;
        }

        .ec-stat-value {
          margin-top: 8px;
          font-size: 25px;
          font-weight: 800;
          letter-spacing: -0.6px;
        }

        .ec-toolbar {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 14px;
          padding: 16px;
          border: 1px solid #e6ebf2;
          border-bottom: 0;
          border-radius: 14px 14px 0 0;
          background: #fff;
        }

        .ec-toolbar h2 {
          margin: 0 0 4px;
          font-size: 15px;
          font-weight: 800;
        }

        .ec-toolbar p {
          margin: 0;
          color: #64748b;
          font-size: 12px;
        }

        .ec-search {
          display: flex;
          gap: 8px;
          width: min(100%, 390px);
        }

        .ec-input,
        .ec-select,
        .ec-textarea {
          width: 100%;
          min-width: 0;
          border: 1px solid #dbe3ef;
          border-radius: 9px;
          background: #fff;
          color: #172033;
          font: inherit;
          outline: none;
        }

        .ec-input,
        .ec-select {
          min-height: 40px;
          padding: 9px 11px;
        }

        .ec-textarea {
          min-height: 90px;
          padding: 11px;
          resize: vertical;
        }

        .ec-input:focus,
        .ec-select:focus,
        .ec-textarea:focus {
          border-color: #60a5fa;
          box-shadow: 0 0 0 3px #dbeafe;
        }

        .ec-table-wrap {
          overflow-x: auto;
          border: 1px solid #e6ebf2;
          border-radius: 0 0 14px 14px;
          background: #fff;
        }

        .ec-table {
          width: 100%;
          border-collapse: collapse;
          text-align: left;
        }

        .ec-table th {
          padding: 13px 15px;
          background: #f8fafc;
          color: #64748b;
          font-size: 11px;
          font-weight: 800;
          letter-spacing: 0.45px;
          text-transform: uppercase;
          white-space: nowrap;
        }

        .ec-table td {
          padding: 15px;
          border-top: 1px solid #edf1f6;
          vertical-align: middle;
        }

        .ec-category-name {
          color: #172033;
          font-weight: 800;
        }

        .ec-slug {
          display: inline-block;
          margin-top: 5px;
          color: #64748b;
          font-size: 12px;
          overflow-wrap: anywhere;
        }

        .ec-description {
          max-width: 280px;
          color: #64748b;
          line-height: 1.5;
          overflow-wrap: anywhere;
        }

        .ec-count {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          min-width: 32px;
          padding: 5px 9px;
          border-radius: 8px;
          background: #eff6ff;
          color: #1d4ed8;
          font-weight: 800;
        }

        .ec-status {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 5px 9px;
          border-radius: 999px;
          font-size: 11px;
          font-weight: 800;
          white-space: nowrap;
        }

        .ec-status::before {
          width: 6px;
          height: 6px;
          border-radius: 50%;
          background: currentColor;
          content: "";
        }

        .ec-status.active {
          background: #dcfce7;
          color: #15803d;
        }

        .ec-status.inactive {
          background: #f1f5f9;
          color: #64748b;
        }

        .ec-actions {
          display: flex;
          justify-content: flex-end;
          flex-wrap: wrap;
          gap: 6px;
          min-width: 200px;
        }

        .ec-small-button {
          min-height: 33px;
          padding: 6px 9px;
          border: 1px solid #dbe3ef;
          border-radius: 8px;
          background: #fff;
          color: #334155;
          font-size: 12px;
          font-weight: 700;
          cursor: pointer;
        }

        .ec-small-button:hover {
          background: #f8fafc;
        }

        .ec-small-button:disabled {
          cursor: not-allowed;
          opacity: 0.5;
        }

        .ec-delete {
          border-color: #fecaca;
          color: #b91c1c;
        }

        .ec-pagination {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 12px;
          padding: 14px 16px;
          border: 1px solid #e6ebf2;
          border-top: 0;
          border-radius: 0 0 14px 14px;
          background: #fff;
        }

        .ec-pagination-info {
          color: #64748b;
          font-size: 12px;
        }

        .ec-page-buttons {
          display: flex;
          gap: 7px;
        }

        .ec-alert {
          margin-bottom: 16px;
          padding: 12px 14px;
          border: 1px solid;
          border-radius: 10px;
          line-height: 1.5;
        }

        .ec-alert.error {
          border-color: #fecaca;
          background: #fef2f2;
          color: #b91c1c;
        }

        .ec-alert.success {
          border-color: #bbf7d0;
          background: #f0fdf4;
          color: #166534;
        }

        .ec-empty {
          padding: 45px 18px !important;
          color: #64748b;
          text-align: center;
        }

        .ec-empty strong {
          display: block;
          margin-bottom: 6px;
          color: #334155;
          font-size: 14px;
        }

        .ec-modal-backdrop {
          position: fixed;
          z-index: 100;
          inset: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 20px;
          background: rgb(15 23 42 / 48%);
        }

        .ec-modal {
          width: 100%;
          max-width: 540px;
          max-height: calc(100dvh - 40px);
          overflow-y: auto;
          border: 1px solid #e2e8f0;
          border-radius: 16px;
          background: #fff;
          box-shadow: 0 25px 80px rgb(15 23 42 / 20%);
        }

        .ec-modal-header {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 12px;
          padding: 20px 22px;
          border-bottom: 1px solid #edf1f6;
        }

        .ec-modal-header h2 {
          margin: 0 0 5px;
          font-size: 18px;
          font-weight: 800;
        }

        .ec-modal-header p {
          margin: 0;
          color: #64748b;
          font-size: 12px;
          line-height: 1.5;
        }

        .ec-close {
          width: 34px;
          height: 34px;
          flex: 0 0 auto;
          border: 1px solid #e2e8f0;
          border-radius: 9px;
          background: #fff;
          color: #475569;
          font-size: 20px;
          cursor: pointer;
        }

        .ec-form {
          display: grid;
          gap: 16px;
          padding: 22px;
        }

        .ec-field {
          display: grid;
          gap: 7px;
        }

        .ec-field label {
          color: #334155;
          font-size: 12px;
          font-weight: 800;
        }

        .ec-hint {
          color: #94a3b8;
          font-size: 11px;
          line-height: 1.5;
        }

        .ec-two-col {
          display: grid;
          grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
          gap: 12px;
        }

        .ec-check-row {
          display: flex;
          align-items: center;
          gap: 9px;
          color: #334155;
          font-weight: 700;
          cursor: pointer;
        }

        .ec-check-row input {
          width: 17px;
          height: 17px;
          accent-color: #2563eb;
        }

        .ec-form-actions {
          display: flex;
          justify-content: flex-end;
          gap: 9px;
          padding-top: 4px;
        }

        .ec-mobile-list {
          display: none;
        }

        @media (max-width: 760px) {
          .ec-heading {
            flex-direction: column;
            align-items: stretch;
            margin-bottom: 16px;
          }

          .ec-heading h1 {
            font-size: 21px;
          }

          .ec-heading > .ec-button {
            width: 100%;
          }

          .ec-stats {
            gap: 8px;
            margin-bottom: 14px;
          }

          .ec-stat {
            padding: 12px;
            border-radius: 11px;
          }

          .ec-stat-label {
            font-size: 10px;
            line-height: 1.4;
          }

          .ec-stat-value {
            margin-top: 6px;
            font-size: 21px;
          }

          .ec-toolbar {
            align-items: stretch;
            flex-direction: column;
            gap: 12px;
            padding: 13px;
          }

          .ec-search {
            width: 100%;
          }

          .ec-search .ec-button {
            flex: 0 0 auto;
          }

          .ec-table-wrap {
            display: none;
          }

          .ec-mobile-list {
            display: grid;
            gap: 10px;
          }

          .ec-mobile-card {
            padding: 14px;
            border: 1px solid #e6ebf2;
            border-radius: 12px;
            background: #fff;
          }

          .ec-mobile-top {
            display: flex;
            align-items: flex-start;
            justify-content: space-between;
            gap: 10px;
          }

          .ec-mobile-description {
            margin: 10px 0;
            color: #64748b;
            line-height: 1.5;
            overflow-wrap: anywhere;
          }

          .ec-mobile-meta {
            display: flex;
            justify-content: space-between;
            align-items: center;
            gap: 10px;
            padding-top: 10px;
            border-top: 1px solid #edf1f6;
            color: #64748b;
            font-size: 12px;
          }

          .ec-mobile-actions {
            display: flex;
            flex-wrap: wrap;
            gap: 7px;
            margin-top: 12px;
          }

          .ec-mobile-actions .ec-small-button {
            flex: 1;
          }

          .ec-pagination {
            align-items: flex-start;
            flex-direction: column;
            padding: 13px;
          }

          .ec-page-buttons {
            width: 100%;
          }

          .ec-page-buttons .ec-button {
            flex: 1;
          }

          .ec-modal-backdrop {
            align-items: flex-end;
            padding: 10px;
          }

          .ec-modal {
            max-height: calc(100dvh - 20px);
            border-radius: 16px;
          }

          .ec-modal-header {
            padding: 17px;
          }

          .ec-form {
            gap: 14px;
            padding: 17px;
          }

          .ec-two-col {
            grid-template-columns: 1fr;
          }
        }
      `}</style>

      <div className="ec-heading">
        <div>
          <h1>Kategori Ebook</h1>
          <p>
            Atur kategori katalog ebook tanpa mengubah riwayat transaksi.
          </p>
        </div>

        <button
          type="button"
          className="ec-button ec-primary"
          onClick={() => startCreate()}
        >
          <span aria-hidden="true">＋</span>
          Tambah Kategori Utama
        </button>
      </div>

      {error && (
        <div className="ec-alert error" role="alert">
          {error}
        </div>
      )}

      {notice && (
        <div className="ec-alert success" role="status">
          {notice}
        </div>
      )}

      <div className="ec-stats">
        <div className="ec-stat">
          <div className="ec-stat-label">Total Kategori</div>
          <div className="ec-stat-value">{pagination.total}</div>
        </div>

        <div className="ec-stat">
          <div className="ec-stat-label">Kategori Aktif di Halaman</div>
          <div className="ec-stat-value">{activeCount}</div>
        </div>

        <div className="ec-stat">
          <div className="ec-stat-label">Kategori Digunakan di Halaman</div>
          <div className="ec-stat-value">{usedCount}</div>
        </div>
      </div>

      <div className="ec-toolbar">
        <div>
          <h2>Daftar Kategori</h2>
          <p>Kategori utama menjadi etalase. Subkategori menjadi pilihan kategori ebook.</p>
        </div>

        <form className="ec-search" onSubmit={performSearch}>
          <input
            className="ec-input"
            type="search"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Cari nama atau slug..."
            aria-label="Cari kategori ebook"
          />
          <button
            type="submit"
            className="ec-button"
            disabled={loading}
          >
            Cari
          </button>
        </form>
      </div>

      <div className="ec-table-wrap">
        <table className="ec-table">
          <thead>
            <tr>
              <th>Kategori</th>
              <th>Induk / Jenis</th>
              <th>Deskripsi</th>
              <th>Urutan</th>
              <th>Ebook</th>
              <th>Status</th>
              <th>Dibuat</th>
              <th style={{ textAlign: "right" }}>Aksi</th>
            </tr>
          </thead>

          <tbody>
            {loading ? (
              <tr>
                <td colSpan={8} className="ec-empty">
                  Memuat kategori...
                </td>
              </tr>
            ) : categories.length === 0 ? (
              <tr>
                <td colSpan={8} className="ec-empty">
                  <strong>Belum ada kategori ditemukan</strong>
                  Tambahkan kategori baru atau ubah kata pencarian.
                </td>
              </tr>
            ) : (
              categories.map((category) => (
                <tr key={category.id}>
                  <td>
                    <div className="ec-category-name">
                      {category.name}
                    </div>
                    <div className="ec-slug">{category.slug}</div>
                  </td>

                  <td>
                    <span className="ec-status active">
                      {category.parent ? category.parent.name : "Kategori Utama"}
                    </span>
                  </td>

                  <td>
                    <div className="ec-description">
                      {category.description || "—"}
                    </div>
                  </td>

                  <td>{category.sortOrder}</td>

                  <td>
                    <span className="ec-count">
                      {category.ebookCount}
                    </span>
                  </td>

                  <td>
                    <span
                      className={`ec-status ${
                        category.isActive ? "active" : "inactive"
                      }`}
                    >
                      {category.isActive ? "Aktif" : "Nonaktif"}
                    </span>
                  </td>

                  <td>{formatDate(category.createdAt)}</td>

                  <td>
                    <div className="ec-actions">
                      {!category.parentId && (
                        <button type="button" className="ec-small-button" onClick={() => startCreate(category.id)} disabled={actionId !== null}>
                          + Subkategori
                        </button>
                      )}
                      <button
                        type="button"
                        className="ec-small-button"
                        onClick={() => startEdit(category)}
                        disabled={actionId !== null}
                      >
                        Edit
                      </button>

                      <button
                        type="button"
                        className="ec-small-button"
                        onClick={() => void toggleStatus(category)}
                        disabled={actionId !== null}
                      >
                        {actionId === category.id
                          ? "Memproses..."
                          : category.isActive
                            ? "Nonaktifkan"
                            : "Aktifkan"}
                      </button>

                      <button
                        type="button"
                        className="ec-small-button ec-delete"
                        onClick={() => void deleteCategory(category)}
                        disabled={
                          actionId !== null ||
                          category.ebookCount > 0 || category.childCount > 0
                        }
                        title={
                          category.childCount > 0
                            ? "Kategori masih memiliki subkategori"
                            : category.ebookCount > 0
                              ? "Kategori masih digunakan ebook"
                              : "Hapus kategori"
                        }
                      >
                        Hapus
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="ec-mobile-list">
        {loading ? (
          <div className="ec-stat">Memuat kategori...</div>
        ) : categories.length === 0 ? (
          <div className="ec-stat">
            <strong>Belum ada kategori ditemukan</strong>
            <p>Ubah pencarian atau tambahkan kategori baru.</p>
          </div>
        ) : (
          categories.map((category) => (
            <div className="ec-mobile-card" key={category.id}>
              <div className="ec-mobile-top">
                <div>
                  <div className="ec-category-name">
                    {category.name}
                  </div>
                  <div className="ec-slug">{category.slug}</div>
                </div>

                <span
                  className={`ec-status ${
                    category.isActive ? "active" : "inactive"
                  }`}
                >
                  {category.isActive ? "Aktif" : "Nonaktif"}
                </span>
              </div>

              <div className="ec-mobile-description">
                {category.description || "Tidak ada deskripsi."}
              </div>

              <div className="ec-mobile-meta">
                <span>{category.ebookCount} ebook</span>
                <span>Urutan {category.sortOrder}</span>
                <span>{formatDate(category.createdAt)}</span>
              </div>

              <div className="ec-mobile-actions">
                <button
                  type="button"
                  className="ec-small-button"
                  onClick={() => startEdit(category)}
                  disabled={actionId !== null}
                >
                  Edit
                </button>

                <button
                  type="button"
                  className="ec-small-button"
                  onClick={() => void toggleStatus(category)}
                  disabled={actionId !== null}
                >
                  {category.isActive ? "Nonaktifkan" : "Aktifkan"}
                </button>

                <button
                  type="button"
                  className="ec-small-button ec-delete"
                  onClick={() => void deleteCategory(category)}
                  disabled={
                    actionId !== null || category.ebookCount > 0 || category.childCount > 0
                  }
                >
                  Hapus
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      <div className="ec-pagination">
        <div className="ec-pagination-info">
          {pagination.total === 0
            ? "Belum ada kategori"
            : `Menampilkan ${
                (pagination.page - 1) * pagination.limit + 1
              }–${Math.min(
                pagination.page * pagination.limit,
                pagination.total
              )} dari ${pagination.total} kategori`}
        </div>

        <div className="ec-page-buttons">
          <button
            type="button"
            className="ec-button"
            onClick={() => void changePage(pagination.page - 1)}
            disabled={
              loading || pagination.page <= 1
            }
          >
            ← Sebelumnya
          </button>

          <button
            type="button"
            className="ec-button"
            onClick={() => void changePage(pagination.page + 1)}
            disabled={
              loading || pagination.page >= pagination.totalPages
            }
          >
            Berikutnya →
          </button>
        </div>
      </div>

      {formOpen && (
        <div
          className="ec-modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeForm();
          }}
        >
          <section
            className="ec-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ec-form-title"
          >
            <div className="ec-modal-header">
              <div>
                <h2 id="ec-form-title">
                  {editingId ? "Edit Kategori" : "Tambah Kategori"}
                </h2>
                <p>
                  Atur kategori utama sebagai etalase dan subkategori sebagai pengelompokan ebook.
                </p>
              </div>

              <button
                type="button"
                className="ec-close"
                aria-label="Tutup formulir"
                onClick={closeForm}
                disabled={saving}
              >
                ×
              </button>
            </div>

            <form className="ec-form" onSubmit={submitForm}>
              <div className="ec-field">
                <label htmlFor="ec-name">Nama Kategori *</label>
                <input
                  id="ec-name"
                  className="ec-input"
                  value={form.name}
                  onChange={(event) => updateName(event.target.value)}
                  maxLength={150}
                  placeholder="Contoh: Strategi Pemasaran"
                  required
                />
              </div>

              <div className="ec-field">
                <label htmlFor="ec-parent">Jenis Kategori</label>
                <select
                  id="ec-parent"
                  className="ec-select"
                  value={form.parentId}
                  onChange={(event) => setForm((current) => ({ ...current, parentId: event.target.value }))}
                >
                  <option value="">Kategori Utama (etalase baru)</option>
                  {parents.filter((item) => item.id !== editingId).map((item) => (
                    <option key={item.id} value={item.id}>Subkategori dari: {item.name}</option>
                  ))}
                </select>
                <span className="ec-hint">Pilih kategori utama untuk membuat subkategori. Kosongkan untuk membuat etalase baru.</span>
              </div>

              <div className="ec-field">
                <label htmlFor="ec-slug">Slug *</label>
                <input
                  id="ec-slug"
                  className="ec-input"
                  value={form.slug}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      slug: makeSlug(event.target.value),
                    }))
                  }
                  maxLength={180}
                  placeholder="strategi-pemasaran"
                  required
                />
                <span className="ec-hint">
                  Otomatis dibuat dari nama saat kategori baru dibuat.
                  Slug harus unik.
                </span>
              </div>

              <div className="ec-field">
                <label htmlFor="ec-description">Deskripsi</label>
                <textarea
                  id="ec-description"
                  className="ec-textarea"
                  value={form.description}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      description: event.target.value,
                    }))
                  }
                  maxLength={1000}
                  placeholder="Jelaskan isi kategori ini..."
                />
              </div>

              <div className="ec-two-col">
                <div className="ec-field">
                  <label htmlFor="ec-order">Urutan Tampilan</label>
                  <input
                    id="ec-order"
                    className="ec-input"
                    type="number"
                    min="0"
                    max="100000"
                    step="1"
                    value={form.sortOrder}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        sortOrder: event.target.value,
                      }))
                    }
                    required
                  />
                </div>

                <div className="ec-field">
                  <label>Status Kategori</label>
                  <label className="ec-check-row">
                    <input
                      type="checkbox"
                      checked={form.isActive}
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          isActive: event.target.checked,
                        }))
                      }
                    />
                    Kategori aktif
                  </label>
                  <span className="ec-hint">
                    Kategori nonaktif nantinya tidak ditampilkan untuk
                    pilihan ebook baru.
                  </span>
                </div>
              </div>

              {error && (
                <div className="ec-alert error" role="alert">
                  {error}
                </div>
              )}

              <div className="ec-form-actions">
                <button
                  type="button"
                  className="ec-button"
                  onClick={closeForm}
                  disabled={saving}
                >
                  Batal
                </button>

                <button
                  type="submit"
                  className="ec-button ec-primary"
                  disabled={saving}
                >
                  {saving
                    ? "Menyimpan..."
                    : editingId
                      ? "Simpan Perubahan"
                      : "Tambah Kategori"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
