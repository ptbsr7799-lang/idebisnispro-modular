"use client";

import { useCallback, useEffect, useState } from "react";

type Category = {
  id: string;
  name: string;
  slug: string;
  isActive: boolean;
  parent: { id: string; name: string; isActive: boolean } | null;
};

type Ebook = {
  id: string;
  title: string;
  slug: string;
  description: string;
  price: number;
  discountPrice: number | null;
  category: string;
  categoryId: string | null;
  categoryInfo: Category | null;
  coverUrl: string;
  pdfUrl: string;
  htmlUrl: string | null;
  isFree: boolean;
  views: number;
  likes: number;
  createdAt: string;
  orderItemCount: number;
  savedCount: number;
  cornerBadgeEnabled: boolean;
  cornerBadgeText: string | null;
  productType?: "SINGLE" | "BUNDLE";
  bundleProductIds?: string[];
  bundleFeatures?: Array<{ key: string; name: string }>;
};

type Pagination = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

type EbookForm = {
  id: string;
  title: string;
  slug: string;
  description: string;
  categoryId: string;
  price: string;
  discountPrice: string;
  coverUrl: string;
  pdfUrl: string;
  htmlUrl: string;
  htmlFile: File | null;
  isFree: boolean;
  cornerBadgeEnabled: boolean;
  cornerBadgeText: string;
  productType: "SINGLE" | "BUNDLE";
  bundleProductIds: string[];
  bundleFeaturesText: string;
};

const BUSINESS_TOOL_FEATURES = [
  { key: "tools-bisnis-hpp-bep", name: "Kalkulator HPP & BEP Otomatis", group: "Bisnis Pemula" },
  { key: "tools-bisnis-arus-kas", name: "Template Pembukuan Arus Kas Harian", group: "Bisnis Pemula" },
  { key: "tools-bisnis-bmc-validasi", name: "Business Model Canvas & Validasi Ide Kit", group: "Bisnis Pemula" },
  { key: "tools-bisnis-template-sop", name: "Paket 20+ Template SOP Siap Edit", group: "Bisnis Autopilot" },
  { key: "tools-bisnis-dashboard-kpi", name: "Dashboard KPI & Evaluasi Kinerja Karyawan", group: "Bisnis Autopilot" },
  { key: "tools-bisnis-kontrak-nda", name: "Template Kontrak Kerja & NDA", group: "Bisnis Autopilot" },
  { key: "tools-bisnis-pitch-deck", name: "Template Pitch Deck Investor", group: "Ekspansi Usaha" },
  { key: "tools-bisnis-proyeksi-keuangan", name: "Kalkulator Proyeksi Keuangan 3–5 Tahun", group: "Ekspansi Usaha" },
  { key: "tools-bisnis-mou-franchise", name: "Draf MoU & Kemitraan/Franchise", group: "Ekspansi Usaha" },
  { key: "tools-bisnis-manajemen-risiko", name: "Template Manajemen Risiko & Kepatuhan (Compliance)", group: "Skala Menengah & Korporasi" },
  { key: "tools-bisnis-struktur-modal", name: "Kalkulator Struktur Modal & Manajemen Utang", group: "Skala Menengah & Korporasi" },
  { key: "tools-bisnis-restrukturisasi-organisasi", name: "Cetak Biru Restrukturisasi Organisasi (C-Level & Divisi)", group: "Skala Menengah & Korporasi" },
  { key: "tools-bisnis-laporan-psak", name: "Template Laporan Keuangan Standar Audit (PSAK)", group: "Skala Menengah & Korporasi" },
  { key: "tools-bisnis-ipo-readiness", name: "Checklist Kesiapan IPO", group: "Corporate to IPO" },
  { key: "tools-bisnis-valuasi-dcf", name: "Kalkulator Valuasi Perusahaan (DCF & Multiples)", group: "Corporate to IPO" },
  { key: "tools-bisnis-gcg", name: "Kerangka Tata Kelola Perusahaan (GCG)", group: "Corporate to IPO" },
] as const;

const emptyForm: EbookForm = {
  id: "",
  title: "",
  slug: "",
  description: "",
  categoryId: "",
  price: "0",
  discountPrice: "",
  coverUrl: "",
  pdfUrl: "",
  htmlUrl: "",
  htmlFile: null,
  isFree: false,
  cornerBadgeEnabled: false,
  cornerBadgeText: "",
  productType: "SINGLE",
  bundleProductIds: [],
  bundleFeaturesText: "",
};

function makeSlug(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function formatRupiah(value: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(value);
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

export default function AdminEbooksPage() {
  const [ebooks, setEbooks] = useState<Ebook[]>([]);
  const [bundleOptions, setBundleOptions] = useState<Ebook[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);

  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 1,
  });

  const [searchInput, setSearchInput] = useState("");
  const [activeSearch, setActiveSearch] = useState("");
  const [form, setForm] = useState<EbookForm>(emptyForm);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [confirmDelete, setConfirmDelete] = useState<Ebook | null>(null);

  const loadCategories = useCallback(async () => {
    try {
      const response = await fetch(
        "/api/admin/ebook-categories?page=1&limit=100&level=leaf",
        { cache: "no-store" }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Kategori ebook gagal dimuat."
        );
      }

      const rows: Category[] = Array.isArray(result.data)
        ? result.data
        : [];

      setCategories(rows.filter((category) => category.isActive && category.parent?.isActive));
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Kategori ebook gagal dimuat."
      );
    }
  }, []);

  const loadEbooks = useCallback(
    async (page = 1, keyword = activeSearch) => {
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
          `/api/admin/ebooks?${params.toString()}`,
          { cache: "no-store" }
        );

        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(
            result.message || "Daftar ebook gagal dimuat."
          );
        }

        setEbooks(Array.isArray(result.data) ? result.data : []);

        setPagination(
          result.pagination || {
            page,
            limit: 10,
            total: 0,
            totalPages: 1,
          }
        );
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Daftar ebook gagal dimuat."
        );
      } finally {
        setLoading(false);
      }
    },
    [activeSearch]
  );

  useEffect(() => {
    void loadCategories();
    void loadEbooks(1, "");
    fetch("/api/admin/ebooks?page=1&limit=50", { cache: "no-store" })
      .then(response => response.json())
      .then(result => { if (result.success) setBundleOptions((result.data || []).filter((item: Ebook) => (item.productType || "SINGLE") === "SINGLE")); })
      .catch(() => setBundleOptions([]));
  }, [loadCategories, loadEbooks]);

  function openCreateModal() {
    setForm({
      ...emptyForm,
      categoryId: categories[0]?.id || "",
    });

    setError("");
    setSuccess("");
    setModalOpen(true);
  }

  function openEditModal(ebook: Ebook) {
    setForm({
      id: ebook.id,
      title: ebook.title,
      slug: ebook.slug,
      description: ebook.description,
      categoryId: ebook.categoryId || ebook.categoryInfo?.id || "",
      price: String(ebook.price),
      discountPrice:
        ebook.discountPrice === null
          ? ""
          : String(ebook.discountPrice),
      coverUrl: ebook.coverUrl,
      pdfUrl: ebook.pdfUrl,
      htmlUrl: ebook.htmlUrl || "",
      htmlFile: null,
      isFree: ebook.isFree,
      productType: ebook.productType || "SINGLE",
      bundleProductIds: ebook.bundleProductIds || [],
      bundleFeaturesText: (ebook.bundleFeatures || []).map(item => `${item.key}|${item.name}`).join("\n"),
      cornerBadgeEnabled: Boolean(ebook.cornerBadgeEnabled),
      cornerBadgeText: ebook.cornerBadgeText || "",
    });

    setError("");
    setSuccess("");
    setModalOpen(true);
  }

  function updateField<K extends keyof EbookForm>(
    key: K,
    value: EbookForm[K]
  ) {
    setForm((previous) => ({
      ...previous,
      [key]: value,
    }));
  }

  async function handleCoverFileChange(
    event: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.name.toLowerCase().endsWith(".svg")) {
      setError("Gambar sampul harus menggunakan format SVG.");
      event.target.value = "";
      return;
    }

    if (file.size === 0 || file.size > 5 * 1024 * 1024) {
      setError("Ukuran file SVG harus lebih dari 0 dan maksimal 5 MB.");
      event.target.value = "";
      return;
    }

    setUploadingCover(true);
    setError("");
    setSuccess("");

    try {
      const uploadData = new FormData();
      uploadData.append("file", file);

      const response = await fetch("/api/admin/ebooks/upload-cover", {
        method: "POST",
        body: uploadData,
      });
      const result = await response.json();

      if (!response.ok || !result.success || !result.data?.coverUrl) {
        throw new Error(result.message || "Upload gambar sampul gagal.");
      }

      updateField("coverUrl", result.data.coverUrl);
      setSuccess("Gambar sampul berhasil diunggah ke Supabase.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload gambar sampul gagal.");
    } finally {
      setUploadingCover(false);
      event.target.value = "";
    }
  }

  function handleHtmlFileChange(
    event: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = event.target.files?.[0] || null;

    if (!file) {
      updateField("htmlFile", null);
      return;
    }

    if (!file.name.toLowerCase().endsWith(".html")) {
      setError("File harus menggunakan ekstensi .html.");
      event.target.value = "";
      return;
    }

    if (file.size === 0) {
      setError("File HTML kosong.");
      event.target.value = "";
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setError("Ukuran file HTML maksimal 10 MB.");
      event.target.value = "";
      return;
    }

    setError("");
    updateField("htmlFile", file);
  }

  async function submitForm(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (uploadingCover) {
      setError("Tunggu sampai upload gambar sampul selesai.");
      return;
    }

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const price = Number(form.price);

      const discountPrice =
        form.discountPrice.trim() === ""
          ? null
          : Number(form.discountPrice);

      if (!form.title.trim()) {
        throw new Error("Judul ebook wajib diisi.");
      }

      if (!form.slug.trim()) {
        throw new Error("Slug ebook wajib diisi.");
      }

      if (!form.categoryId) {
        throw new Error("Silakan pilih kategori ebook.");
      }

      if (!Number.isSafeInteger(price) || price < 0) {
        throw new Error(
          "Harga ebook harus berupa angka bulat nonnegatif."
        );
      }

      if (
        discountPrice !== null &&
        (!Number.isSafeInteger(discountPrice) ||
          discountPrice < 0 ||
          discountPrice >= price)
      ) {
        throw new Error(
          "Harga diskon harus berupa angka bulat dan lebih rendah dari harga normal."
        );
      }

      if (
        form.productType === "SINGLE" &&
        !form.pdfUrl.trim() &&
        !form.htmlUrl.trim() &&
        !form.htmlFile
      ) {
        throw new Error(
          "Silakan masukkan file PDF atau pilih file HTML ebook."
        );
      }

      // Upload HTML terlebih dahulu jika ada file baru.
      let htmlUrl = form.htmlUrl.trim();

      if (form.productType === "SINGLE" && form.htmlFile) {
        const uploadData = new FormData();

        uploadData.append("file", form.htmlFile);

        const uploadResponse = await fetch(
          "/api/admin/ebooks/upload-html",
          {
            method: "POST",
            body: uploadData,
          }
        );

        const uploadResult = await uploadResponse.json();

        if (!uploadResponse.ok || !uploadResult.success) {
          throw new Error(
            uploadResult.message || "Upload file HTML gagal."
          );
        }

        htmlUrl = uploadResult.data.htmlUrl;
      }

      const payload = {
        ...(form.id ? { id: form.id } : {}),
        title: form.title.trim(),
        slug: makeSlug(form.slug),
        description: form.description.trim(),
        categoryId: form.categoryId,
        price,
        discountPrice,
        coverUrl: form.coverUrl.trim(),
        pdfUrl: form.productType === "BUNDLE" ? "" : form.pdfUrl.trim(),
        htmlUrl: form.productType === "BUNDLE" ? "" : htmlUrl,
        isFree: form.isFree,
        cornerBadgeEnabled: form.cornerBadgeEnabled,
        cornerBadgeText: form.cornerBadgeText.trim(),
        productType: form.productType,
        bundleProductIds: form.productType === "BUNDLE" ? form.bundleProductIds : [],
        bundleFeatures: form.productType === "BUNDLE" ? form.bundleFeaturesText.split("\n").map(line => line.trim()).filter(Boolean).map(line => { const [key, ...name] = line.split("|"); return { key: key.trim(), name: name.join("|").trim() }; }) : [],
      };

      const response = await fetch("/api/admin/ebooks", {
        method: form.id ? "PATCH" : "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Ebook gagal disimpan."
        );
      }

      setModalOpen(false);
      setSuccess(result.message || "Ebook berhasil disimpan.");

      await loadEbooks(form.id ? pagination.page : 1);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Ebook gagal disimpan."
      );
    } finally {
      setSaving(false);
    }
  }

  async function deleteEbook() {
    if (!confirmDelete) return;

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch("/api/admin/ebooks", {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          id: confirmDelete.id,
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Ebook gagal dihapus."
        );
      }

      setConfirmDelete(null);
      setSuccess(result.message || "Ebook berhasil dihapus.");

      const nextPage =
        ebooks.length === 1 && pagination.page > 1
          ? pagination.page - 1
          : pagination.page;

      await loadEbooks(nextPage);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Ebook gagal dihapus."
      );

      setConfirmDelete(null);
    } finally {
      setSaving(false);
    }
  }

  function performSearch(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const keyword = searchInput.trim();

    setActiveSearch(keyword);
    void loadEbooks(1, keyword);
  }

  const totalFree = ebooks.filter((ebook) => ebook.isFree).length;
  const totalPaid = ebooks.filter((ebook) => !ebook.isFree).length;

  return (
    <div className="ebook-admin">
      <style jsx>{`
        .ebook-admin {
          color: #172033;
          width: 100%;
          min-width: 0;
          padding: 4px;
        }

        .page-heading {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 16px;
          margin-bottom: 22px;
        }

        .page-heading h1 {
          margin: 0;
          font-size: 25px;
          font-weight: 800;
          letter-spacing: -0.6px;
        }

        .page-heading p {
          margin: 7px 0 0;
          color: #64748b;
          font-size: 13px;
          line-height: 1.6;
        }

        .primary-btn,
        .secondary-btn,
        .danger-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 7px;
          min-height: 40px;
          border-radius: 10px;
          padding: 9px 14px;
          border: 1px solid transparent;
          font-size: 13px;
          font-weight: 700;
          cursor: pointer;
          transition: 0.15s ease;
        }

        .primary-btn {
          color: white;
          background: #2563eb;
        }

        .primary-btn:hover {
          background: #1d4ed8;
        }

        .secondary-btn {
          color: #334155;
          background: white;
          border-color: #dbe3ef;
        }

        .danger-btn {
          color: white;
          background: #dc2626;
        }

        .primary-btn:disabled,
        .secondary-btn:disabled,
        .danger-btn:disabled {
          opacity: 0.55;
          cursor: not-allowed;
        }

        .stats {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 14px;
          margin-bottom: 20px;
        }

        .stat-card {
          background: white;
          border: 1px solid #e5eaf2;
          border-radius: 14px;
          padding: 17px;
          min-width: 0;
        }

        .stat-label {
          color: #64748b;
          font-size: 12px;
          font-weight: 600;
        }

        .stat-number {
          margin-top: 8px;
          font-size: 24px;
          line-height: 1.2;
          font-weight: 800;
          overflow-wrap: anywhere;
        }

        .toolbar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          margin-bottom: 14px;
        }

        .search-form {
          display: flex;
          flex: 1;
          gap: 8px;
          max-width: 520px;
        }

        .search-input {
          width: 100%;
          min-width: 0;
          height: 41px;
          border: 1px solid #dbe3ef;
          border-radius: 10px;
          padding: 0 12px;
          background: white;
          color: #172033;
          outline: none;
          font-size: 13px;
        }

        .search-input:focus,
        .field:focus,
        .textarea:focus {
          border-color: #2563eb;
          box-shadow: 0 0 0 3px #2563eb15;
        }

        .result-count {
          white-space: nowrap;
          color: #64748b;
          font-size: 12px;
        }

        .table-wrap {
          overflow: auto;
          background: white;
          border: 1px solid #e5eaf2;
          border-radius: 14px;
        }

        table {
          width: 100%;
          border-collapse: collapse;
          min-width: 840px;
        }

        th {
          background: #f8fafc;
          color: #64748b;
          font-size: 11px;
          text-align: left;
          text-transform: uppercase;
          letter-spacing: 0.45px;
          font-weight: 800;
          padding: 13px 15px;
          border-bottom: 1px solid #e5eaf2;
        }

        td {
          padding: 13px 15px;
          font-size: 12px;
          border-bottom: 1px solid #edf1f7;
          vertical-align: middle;
        }

        tbody tr:last-child td {
          border-bottom: 0;
        }

        .ebook-info {
          display: flex;
          align-items: center;
          gap: 12px;
          min-width: 235px;
        }

        .cover {
          width: 48px;
          height: 62px;
          flex-shrink: 0;
          border: 1px solid #e5eaf2;
          border-radius: 7px;
          object-fit: cover;
          background: #f1f5f9;
        }

        .cover-placeholder {
          display: grid;
          place-items: center;
          color: #94a3b8;
          font-size: 18px;
        }

        .ebook-title {
          font-weight: 750;
          font-size: 13px;
          color: #172033;
          line-height: 1.5;
          overflow-wrap: anywhere;
        }

        .muted {
          color: #64748b;
          font-size: 11px;
          margin-top: 4px;
          overflow-wrap: anywhere;
        }

        .pill {
          display: inline-flex;
          align-items: center;
          border-radius: 999px;
          padding: 5px 9px;
          font-size: 10px;
          font-weight: 800;
          white-space: nowrap;
        }

        .pill-free {
          color: #047857;
          background: #d1fae5;
        }

        .pill-paid {
          color: #1d4ed8;
          background: #dbeafe;
        }

        .pill-category {
          color: #475569;
          background: #f1f5f9;
          white-space: normal;
        }

        .actions {
          display: flex;
          gap: 7px;
          align-items: center;
        }

        .action-btn {
          border: 1px solid #dbe3ef;
          background: white;
          color: #334155;
          border-radius: 8px;
          padding: 7px 9px;
          cursor: pointer;
          font-size: 11px;
          font-weight: 700;
        }

        .action-btn:hover {
          background: #f8fafc;
        }

        .action-delete {
          color: #dc2626;
          border-color: #fecaca;
        }

        .empty-state {
          text-align: center;
          color: #64748b;
          padding: 42px 18px;
          font-size: 13px;
        }

        .loading {
          padding: 35px;
          text-align: center;
          color: #64748b;
          font-size: 13px;
        }

        .pagination {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          padding: 15px 2px 0;
        }

        .page-buttons {
          display: flex;
          align-items: center;
          gap: 7px;
        }

        .page-indicator {
          color: #64748b;
          font-size: 12px;
          white-space: nowrap;
        }

        .notice {
          padding: 12px 14px;
          border-radius: 10px;
          margin-bottom: 14px;
          font-size: 12px;
          line-height: 1.6;
          overflow-wrap: anywhere;
        }

        .notice-error {
          background: #fef2f2;
          color: #b91c1c;
          border: 1px solid #fecaca;
        }

        .notice-success {
          background: #ecfdf5;
          color: #047857;
          border: 1px solid #a7f3d0;
        }

        .mobile-list {
          display: none;
        }

        .modal-backdrop {
          position: fixed;
          inset: 0;
          z-index: 1000;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 18px;
          background: rgba(15, 23, 42, 0.56);
          overflow-y: auto;
        }

        .modal {
          width: 100%;
          max-width: 720px;
          max-height: calc(100dvh - 36px);
          overflow-y: auto;
          border-radius: 16px;
          background: white;
          box-shadow: 0 24px 70px #0f172a35;
        }

        .modal-small {
          max-width: 480px;
        }

        .modal-header {
          position: sticky;
          top: 0;
          z-index: 2;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          padding: 18px 22px;
          border-bottom: 1px solid #e5eaf2;
          background: white;
        }

        .modal-header h2 {
          margin: 0;
          font-size: 17px;
          font-weight: 800;
        }

        .close-btn {
          width: 34px;
          height: 34px;
          border: 1px solid #e2e8f0;
          border-radius: 9px;
          background: white;
          cursor: pointer;
          color: #64748b;
          font-size: 20px;
        }

        .form-body {
          padding: 20px 22px;
        }

        .form-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 16px;
        }

        .form-field {
          display: flex;
          flex-direction: column;
          gap: 7px;
          min-width: 0;
        }

        .full-width {
          grid-column: 1 / -1;
        }

        .field-label {
          font-size: 12px;
          font-weight: 750;
          color: #334155;
        }

        .field {
          width: 100%;
          min-width: 0;
          height: 42px;
          border: 1px solid #dbe3ef;
          border-radius: 9px;
          background: white;
          color: #172033;
          padding: 0 11px;
          font: inherit;
          font-size: 13px;
          outline: none;
        }

        .textarea {
          width: 100%;
          min-height: 110px;
          resize: vertical;
          border: 1px solid #dbe3ef;
          border-radius: 9px;
          background: white;
          color: #172033;
          padding: 11px;
          font: inherit;
          font-size: 13px;
          outline: none;
          line-height: 1.6;
        }

        .field-help {
          color: #64748b;
          font-size: 11px;
          line-height: 1.5;
        }

        .file-box {
          padding: 13px;
          border: 1px dashed #93a9c7;
          border-radius: 10px;
          background: #f8fafc;
        }

        .file-box input {
          width: 100%;
          font-size: 12px;
          color: #334155;
        }

        .file-status {
          margin-top: 9px;
          padding: 9px 10px;
          border-radius: 8px;
          background: #eff6ff;
          color: #1d4ed8;
          font-size: 11px;
          overflow-wrap: anywhere;
        }

        .free-toggle {
          display: flex;
          align-items: flex-start;
          gap: 10px;
          padding: 13px;
          border: 1px solid #dbe3ef;
          border-radius: 10px;
          background: #f8fafc;
        }

        .free-toggle input {
          margin-top: 3px;
          width: 16px;
          height: 16px;
          accent-color: #2563eb;
        }

        .free-toggle strong {
          display: block;
          font-size: 12px;
        }

        .free-toggle span {
          display: block;
          margin-top: 4px;
          color: #64748b;
          font-size: 11px;
          line-height: 1.5;
        }

        .modal-footer {
          position: sticky;
          bottom: 0;
          display: flex;
          justify-content: flex-end;
          gap: 9px;
          padding: 15px 22px;
          background: white;
          border-top: 1px solid #e5eaf2;
        }

        .confirm-copy {
          padding: 22px;
          color: #475569;
          font-size: 13px;
          line-height: 1.7;
        }

        .confirm-copy strong {
          color: #172033;
        }

        @media (max-width: 760px) {
          .ebook-admin {
            padding: 0;
          }

          .page-heading {
            align-items: center;
            gap: 10px;
            margin-bottom: 17px;
          }

          .page-heading h1 {
            font-size: 20px;
          }

          .page-heading p {
            font-size: 11px;
            margin-top: 5px;
          }

          .primary-btn,
          .secondary-btn,
          .danger-btn {
            min-height: 37px;
            padding: 8px 10px;
            font-size: 11px;
          }

          .stats {
            gap: 8px;
            margin-bottom: 15px;
          }

          .stat-card {
            padding: 12px 10px;
            border-radius: 11px;
          }

          .stat-label {
            font-size: 10px;
            line-height: 1.4;
          }

          .stat-number {
            font-size: 19px;
            margin-top: 6px;
          }

          .toolbar {
            align-items: stretch;
            flex-direction: column;
          }

          .search-form {
            max-width: none;
          }

          .result-count {
            font-size: 11px;
          }

          .table-wrap {
            display: none;
          }

          .mobile-list {
            display: grid;
            gap: 10px;
          }

          .mobile-card {
            display: flex;
            gap: 12px;
            padding: 12px;
            border: 1px solid #e5eaf2;
            border-radius: 12px;
            background: white;
            min-width: 0;
          }

          .mobile-card .cover {
            width: 57px;
            height: 74px;
          }

          .mobile-content {
            min-width: 0;
            flex: 1;
          }

          .mobile-title {
            font-size: 12px;
            line-height: 1.5;
            font-weight: 800;
            overflow-wrap: anywhere;
          }

          .mobile-meta {
            display: flex;
            flex-wrap: wrap;
            gap: 6px;
            margin-top: 7px;
          }

          .mobile-price {
            font-size: 12px;
            font-weight: 800;
            margin-top: 8px;
          }

          .mobile-actions {
            display: flex;
            gap: 7px;
            margin-top: 10px;
          }

          .action-btn {
            padding: 7px 9px;
            font-size: 10px;
          }

          .pagination {
            align-items: flex-start;
            flex-direction: column;
            padding-top: 14px;
          }

          .page-buttons {
            width: 100%;
          }

          .page-buttons button {
            flex: 1;
          }

          .modal-backdrop {
            align-items: flex-end;
            padding: 0;
          }

          .modal {
            max-height: 94dvh;
            border-radius: 17px 17px 0 0;
          }

          .modal-header {
            padding: 16px;
          }

          .form-body {
            padding: 16px;
          }

          .form-grid {
            grid-template-columns: minmax(0, 1fr);
            gap: 13px;
          }

          .full-width {
            grid-column: auto;
          }

          .modal-footer {
            padding: 13px 16px;
          }

          .modal-footer button {
            flex: 1;
          }

          .confirm-copy {
            padding: 18px 16px;
          }
        }
      `}</style>

      <div className="page-heading">
        <div>
          <h1>Manajemen Ebook</h1>
          <p>Kelola katalog, kategori, harga, dan informasi ebook.</p>
        </div>

        <button
          className="primary-btn"
          onClick={openCreateModal}
          type="button"
        >
          <span>＋</span> Tambah Ebook
        </button>
      </div>

      {error && (
        <div className="notice notice-error" role="alert">
          {error}
        </div>
      )}

      {success && (
        <div className="notice notice-success" role="status">
          {success}
        </div>
      )}

      <div className="stats">
        <div className="stat-card">
          <div className="stat-label">Total Hasil Pencarian</div>
          <div className="stat-number">
            {pagination.total.toLocaleString("id-ID")}
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-label">Ebook Gratis di Halaman</div>
          <div className="stat-number">{totalFree}</div>
        </div>

        <div className="stat-card">
          <div className="stat-label">Ebook Berbayar di Halaman</div>
          <div className="stat-number">{totalPaid}</div>
        </div>
      </div>

      <div className="toolbar">
        <form className="search-form" onSubmit={performSearch}>
          <input
            className="search-input"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Cari judul, slug, atau deskripsi ebook..."
            aria-label="Cari ebook"
          />

          <button className="primary-btn" type="submit">
            Cari
          </button>
        </form>

        <div className="result-count">
          Menampilkan {ebooks.length} dari{" "}
          {pagination.total.toLocaleString("id-ID")} ebook
        </div>
      </div>

      {loading ? (
        <div className="loading">Memuat data ebook...</div>
      ) : ebooks.length === 0 ? (
        <div className="empty-state">
          Belum ada ebook yang cocok dengan pencarian.
        </div>
      ) : (
        <>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Ebook</th>
                  <th>Kategori</th>
                  <th>Harga</th>
                  <th>Data Anggota</th>
                  <th>Tanggal</th>
                  <th>Aksi</th>
                </tr>
              </thead>

              <tbody>
                {ebooks.map((ebook) => (
                  <tr key={ebook.id}>
                    <td>
                      <div className="ebook-info">
                        {ebook.coverUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            className="cover"
                            src={ebook.coverUrl}
                            alt={`Sampul ${ebook.title}`}
                          />
                        ) : (
                          <div className="cover cover-placeholder">▤</div>
                        )}

                        <div>
                          <div className="ebook-title">{ebook.title}</div>
                          <div className="muted">{ebook.slug}</div>
                          <div className="muted">
                            {ebook.views.toLocaleString("id-ID")} tayangan
                          </div>
                        </div>
                      </div>
                    </td>

                    <td>
                      <span className="pill pill-category">
                        {ebook.categoryInfo?.name || "Kategori lama"}
                      </span>
                    </td>

                    <td>
                      {ebook.isFree ? (
                        <span className="pill pill-free">Gratis</span>
                      ) : (
                        <div>
                          <div style={{ fontWeight: 800 }}>
                            {formatRupiah(
                              ebook.discountPrice ?? ebook.price
                            )}
                          </div>

                          {ebook.discountPrice !== null && (
                            <div
                              className="muted"
                              style={{ textDecoration: "line-through" }}
                            >
                              {formatRupiah(ebook.price)}
                            </div>
                          )}
                        </div>
                      )}
                    </td>

                    <td>
                      <div>{ebook.orderItemCount} item pesanan</div>
                      <div className="muted">
                        {ebook.savedCount} koleksi anggota
                      </div>
                    </td>

                    <td>{formatDate(ebook.createdAt)}</td>

                    <td>
                      <div className="actions">
                        <button
                          className="action-btn"
                          type="button"
                          onClick={() => openEditModal(ebook)}
                        >
                          Edit
                        </button>

                        <button
                          className="action-btn action-delete"
                          type="button"
                          onClick={() => {
                            setError("");
                            setConfirmDelete(ebook);
                          }}
                        >
                          Hapus
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mobile-list">
            {ebooks.map((ebook) => (
              <div className="mobile-card" key={ebook.id}>
                {ebook.coverUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    className="cover"
                    src={ebook.coverUrl}
                    alt={`Sampul ${ebook.title}`}
                  />
                ) : (
                  <div className="cover cover-placeholder">▤</div>
                )}

                <div className="mobile-content">
                  <div className="mobile-title">{ebook.title}</div>
                  <div className="muted">{ebook.slug}</div>

                  <div className="mobile-meta">
                    <span className="pill pill-category">
                      {ebook.categoryInfo?.name || "Kategori lama"}
                    </span>

                    <span
                      className={`pill ${
                        ebook.isFree ? "pill-free" : "pill-paid"
                      }`}
                    >
                      {ebook.isFree ? "Gratis" : "Berbayar"}
                    </span>
                  </div>

                  <div className="mobile-price">
                    {ebook.isFree
                      ? "Gratis"
                      : formatRupiah(
                          ebook.discountPrice ?? ebook.price
                        )}
                  </div>

                  <div className="muted">
                    {ebook.orderItemCount} pesanan · {ebook.savedCount}{" "}
                    koleksi · {formatDate(ebook.createdAt)}
                  </div>

                  <div className="mobile-actions">
                    <button
                      className="action-btn"
                      type="button"
                      onClick={() => openEditModal(ebook)}
                    >
                      Edit
                    </button>

                    <button
                      className="action-btn action-delete"
                      type="button"
                      onClick={() => {
                        setError("");
                        setConfirmDelete(ebook);
                      }}
                    >
                      Hapus
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="pagination">
            <div className="page-indicator">
              Halaman {pagination.page} dari {pagination.totalPages}
            </div>

            <div className="page-buttons">
              <button
                className="secondary-btn"
                type="button"
                disabled={loading || pagination.page <= 1}
                onClick={() => void loadEbooks(pagination.page - 1)}
              >
                ← Sebelumnya
              </button>

              <button
                className="secondary-btn"
                type="button"
                disabled={
                  loading || pagination.page >= pagination.totalPages
                }
                onClick={() => void loadEbooks(pagination.page + 1)}
              >
                Berikutnya →
              </button>
            </div>
          </div>
        </>
      )}

      {modalOpen && (
        <div
          className="modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !saving) {
              setModalOpen(false);
            }
          }}
        >
          <section
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ebook-modal-title"
          >
            <div className="modal-header">
              <h2 id="ebook-modal-title">
                {form.id ? "Edit Ebook" : "Tambah Ebook"}
              </h2>

              <button
                className="close-btn"
                type="button"
                onClick={() => setModalOpen(false)}
                disabled={saving}
                aria-label="Tutup"
              >
                ×
              </button>
            </div>

            <form onSubmit={submitForm}>
              <div className="form-body">
                {error && (
                  <div className="notice notice-error">{error}</div>
                )}

                {categories.length === 0 && (
                  <div className="notice notice-error">
                    Belum ada kategori aktif. Buat atau aktifkan kategori
                    melalui menu Kategori Ebook terlebih dahulu.
                  </div>
                )}

                <div className="form-grid">
                  <label className="form-field full-width">
                    <span className="field-label">Judul Ebook *</span>
                    <input
                      className="field"
                      value={form.title}
                      onChange={(event) => {
                        const title = event.target.value;

                        setForm((previous) => ({
                          ...previous,
                          title,
                          slug:
                            previous.slug === "" ||
                            previous.slug === makeSlug(previous.title)
                              ? makeSlug(title)
                              : previous.slug,
                        }));
                      }}
                      maxLength={250}
                      required
                      placeholder="Contoh: Panduan Memulai Bisnis"
                    />
                  </label>

                  <label className="form-field full-width">
                    <span className="field-label">Slug URL *</span>
                    <input
                      className="field"
                      value={form.slug}
                      onChange={(event) =>
                        updateField("slug", makeSlug(event.target.value))
                      }
                      maxLength={250}
                      required
                      placeholder="panduan-memulai-bisnis"
                    />
                    <span className="field-help">
                      Digunakan sebagai identitas URL ebook.
                    </span>
                  </label>

                  <label className="form-field full-width">
                    <span className="field-label">Deskripsi *</span>
                    <textarea
                      className="textarea"
                      value={form.description}
                      onChange={(event) =>
                        updateField("description", event.target.value)
                      }
                      maxLength={10000}
                      required
                      placeholder={"Contoh paragraf\n\nKeunggulan ebook ini:\n- Mudah dipahami\n- Bisa langsung dipraktikkan\n\nTahapan belajar:\n1. Kenali peluang\n2. Susun strategi"}
                    />
                    <span className="field-help">
                      Pisahkan paragraf dengan satu baris kosong. Gunakan tanda - atau • untuk bullet, dan 1. 2. 3. untuk numbering. Teks **tebal** dan *miring* juga didukung.
                    </span>
                  </label>

                  <label className="form-field full-width">
                    <span className="field-label">Kategori *</span>
                    <select
                      className="field"
                      value={form.categoryId}
                      onChange={(event) =>
                        updateField("categoryId", event.target.value)
                      }
                      required
                    >
                      <option value="">Pilih kategori</option>
                      {categories.map((category) => (
                        <option key={category.id} value={category.id}>
                          {category.parent ? category.parent.name + " › " : ""}{category.name}
                        </option>
                      ))}
                    </select>
                    <span className="field-help">
                      Kategori dikelola melalui menu Kategori Ebook.
                    </span>
                  </label>

                  <label className="form-field">
                    <span className="field-label">Harga Normal (Rp) *</span>
                    <input
                      className="field"
                      type="number"
                      min="0"
                      step="1"
                      value={form.price}
                      onChange={(event) =>
                        updateField("price", event.target.value)
                      }
                      required
                      disabled={form.isFree}
                    />
                  </label>

                  <label className="form-field">
                    <span className="field-label">Harga Diskon (Rp)</span>
                    <input
                      className="field"
                      type="number"
                      min="0"
                      step="1"
                      value={form.discountPrice}
                      onChange={(event) =>
                        updateField("discountPrice", event.target.value)
                      }
                      disabled={form.isFree}
                      placeholder="Kosongkan jika tidak ada"
                    />
                  </label>

                  <label className="form-field full-width">
                    <span className="field-label">Jenis Produk *</span>
                    <select className="field" value={form.productType} onChange={event => updateField("productType", event.target.value as "SINGLE" | "BUNDLE")}>
                      <option value="SINGLE">Produk Tunggal</option><option value="BUNDLE">Paket Bundling</option>
                    </select>
                    <span className="field-help">Produk tunggal tetap menggunakan alur ebook seperti biasa. Paket Bundling menggabungkan beberapa produk dan hak akses fitur.</span>
                  </label>
                  {form.productType === "BUNDLE" && <>
                    <div className="form-field full-width"><span className="field-label">Produk yang Termasuk dalam Paket *</span>
                      <div style={{ maxHeight: 220, overflowY: "auto", border: "1px solid #dbe3ef", borderRadius: 10, padding: 12, display: "grid", gap: 8 }}>
                        {bundleOptions.filter(item => item.id !== form.id).map(item => <label key={item.id} style={{ display: "flex", gap: 9, alignItems: "center", fontSize: 13 }}><input type="checkbox" checked={form.bundleProductIds.includes(item.id)} onChange={event => updateField("bundleProductIds", event.target.checked ? [...form.bundleProductIds, item.id] : form.bundleProductIds.filter(id => id !== item.id))}/><span>{item.title}</span></label>)}
                        {bundleOptions.filter(item => item.id !== form.id).length === 0 && <span className="field-help">Belum ada produk tunggal yang dapat dimasukkan.</span>}
                      </div><span className="field-help">Setiap paket berdiri sendiri dan tidak mewarisi isi paket lain.</span>
                    </div>
                    <div className="form-field full-width">
                      <span className="field-label">Bonus Tools Bisnis</span>
                      <span className="field-help">Centang tool yang otomatis diberikan kepada pembeli paket setelah pembayaran diverifikasi PAID.</span>
                      {["Bisnis Pemula", "Bisnis Autopilot", "Ekspansi Usaha", "Corporate to IPO"].map(group => (
                        <div key={group} style={{ marginTop: 12 }}>
                          <strong style={{ display: "block", fontSize: 13, marginBottom: 8, color: "#334155" }}>{group}</strong>
                          <div style={{ display: "grid", gap: 8, gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))" }}>
                            {BUSINESS_TOOL_FEATURES.filter(feature => feature.group === group).map(feature => {
                              const checked = form.bundleFeaturesText.split("\n").some(line => line.split("|")[0].trim() === feature.key);
                              return <label key={feature.key} style={{ display: "flex", gap: 9, alignItems: "flex-start", border: "1px solid #e2e8f0", borderRadius: 10, padding: 10, fontSize: 12 }}>
                                <input type="checkbox" checked={checked} onChange={event => {
                                  const lines = form.bundleFeaturesText.split("\n").map(line => line.trim()).filter(Boolean);
                                  const next = event.target.checked
                                    ? [...lines.filter(line => line.split("|")[0].trim() !== feature.key), feature.key + "|" + feature.name]
                                    : lines.filter(line => line.split("|")[0].trim() !== feature.key);
                                  updateField("bundleFeaturesText", next.join("\n"));
                                }} />
                                <span>{feature.name}</span>
                              </label>;
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                    <label className="form-field full-width"><span className="field-label">Fitur / Hak Akses Paket Lainnya</span>
                      <textarea className="textarea" value={form.bundleFeaturesText} onChange={event => updateField("bundleFeaturesText", event.target.value)} placeholder={"forum|Akses Forum Premium"} />
                      <span className="field-help">Fitur umum lain tetap dapat ditambahkan satu per baris dengan format kode|nama. Pilihan Tools Bisnis di atas otomatis tersimpan di daftar ini.</span>
                    </label>
                  </>}
                  <div className="form-field full-width">
                    <span className="field-label">Gambar Sampul Ebook *</span>
                    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10 }}>
                      <label className="secondary-btn" style={{ position: "relative", overflow: "hidden", cursor: uploadingCover || saving ? "not-allowed" : "pointer", opacity: uploadingCover || saving ? 0.6 : 1 }}>
                        {uploadingCover ? "Mengunggah SVG..." : "Pilih & Upload File SVG"}
                        <input
                          type="file"
                          accept=".svg,image/svg+xml"
                          onChange={handleCoverFileChange}
                          disabled={uploadingCover || saving}
                          style={{ position: "absolute", inset: 0, width: "100%", height: "100%", opacity: 0, cursor: "pointer" }}
                        />
                      </label>
                      <span className="field-help">Format SVG, maksimal 5 MB. File disimpan di Supabase Storage bucket images.</span>
                    </div>
                    <label className="form-field" style={{ marginTop: 12 }}>
                      <span className="field-label">Atau masukkan URL gambar secara manual</span>
                      <input
                        className="field"
                        type="url"
                        value={form.coverUrl}
                        onChange={(event) => updateField("coverUrl", event.target.value)}
                        required
                        placeholder="https://contoh.com/sampul.svg"
                      />
                    </label>
                    {form.coverUrl ? (
                      <div style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 12, padding: 10, border: "1px solid #e5eaf2", borderRadius: 10, background: "#f8fafc" }}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={form.coverUrl} alt="Pratinjau gambar sampul" style={{ width: 76, height: 100, objectFit: "contain", borderRadius: 6, background: "#fff" }} />
                        <span className="field-help" style={{ overflowWrap: "anywhere" }}>Pratinjau gambar sampul</span>
                      </div>
                    ) : null}
                  </div>

                  <label className="form-field full-width">
                    <span className="field-label">
                      File PDF (Opsional)
                    </span>
                    <input
                      className="field"
                      type="text"
                      value={form.pdfUrl}
                      onChange={(event) =>
                        updateField("pdfUrl", event.target.value)
                      }
                      placeholder="Nama-file-ebook.pdf atau URL PDF"
                    />
                    <span className="field-help">
                      Untuk ebook lama yang masih menggunakan PDF.
                      Bisa dikosongkan jika menggunakan HTML.
                    </span>
                  </label>

                  <div className="form-field full-width">
                    <span className="field-label">
                      File HTML Ebook
                    </span>

                    <div className="file-box">
                      <input
                        type="file"
                        accept=".html,text/html"
                        onChange={handleHtmlFileChange}
                        disabled={saving}
                      />

                      {form.htmlFile ? (
                        <div className="file-status">
                          <strong>File baru dipilih:</strong>
                          <br />
                          {form.htmlFile.name}
                          <br />
                          Ukuran:{" "}
                          {(form.htmlFile.size / 1024).toFixed(1)} KB
                        </div>
                      ) : form.htmlUrl ? (
                        <div className="file-status">
                          <strong>File HTML sudah tersimpan.</strong>
                          <br />
                          {form.htmlUrl}
                          <br />
                          Pilih file baru jika ingin menggantinya.
                        </div>
                      ) : (
                        <div className="field-help" style={{ marginTop: 9 }}>
                          Belum ada file HTML. Pilih dokumen .html untuk
                          mengunggah ebook ke bucket private ebooks-html.
                        </div>
                      )}
                    </div>

                    <span className="field-help">
                      Maksimal 10 MB. File akan diunggah ke Supabase
                      Storage saat tombol Simpan ditekan.
                    </span>
                  </div>

                  <div className="form-field full-width">
                    <div className="free-toggle">
                      <input type="checkbox" checked={form.cornerBadgeEnabled}
                        onChange={(event) => updateField("cornerBadgeEnabled", event.target.checked)} />
                      <span>
                        <strong>Tampilkan Corner Badge / Diagonal Badge</strong>
                        <span>Aktifkan untuk memberi lencana khusus pada kartu ebook ini.</span>
                      </span>
                    </div>
                    <label className="form-field" style={{ marginTop: 10 }}>
                      <span className="field-label">Nama Penanda Status</span>
                      <input className="field" type="text" value={form.cornerBadgeText}
                        onChange={(event) => updateField("cornerBadgeText", event.target.value)}
                        maxLength={40} disabled={!form.cornerBadgeEnabled}
                        placeholder="Contoh: Premium, Best Seller, New, Diskon" />
                      <span className="field-help">Teks ini tampil sebagai pita diagonal pada sampul ebook.</span>
                    </label>
                  </div>

                  <div className="form-field full-width">
                    <label className="free-toggle">
                      <input
                        type="checkbox"
                        checked={form.isFree}
                        onChange={(event) =>
                          updateField("isFree", event.target.checked)
                        }
                      />
                      <span>
                        <strong>Tandai sebagai ebook gratis</strong>
                        <span>
                          Ebook gratis disimpan dengan harga Rp0 dan tanpa
                          harga diskon. Pengaturan ini tidak mengubah riwayat
                          transaksi yang sudah ada.
                        </span>
                      </span>
                    </label>
                  </div>
                </div>
              </div>

              <div className="modal-footer">
                <button
                  className="secondary-btn"
                  type="button"
                  onClick={() => setModalOpen(false)}
                  disabled={saving}
                >
                  Batal
                </button>

                <button
                  className="primary-btn"
                  type="submit"
                  disabled={saving || uploadingCover || categories.length === 0}
                >
                  {uploadingCover
                    ? "Mengunggah gambar..."
                    : saving
                    ? form.htmlFile
                      ? "Mengunggah dan menyimpan..."
                      : "Menyimpan..."
                    : form.id
                      ? "Simpan Perubahan"
                      : "Tambah Ebook"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {confirmDelete && (
        <div
          className="modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !saving) {
              setConfirmDelete(null);
            }
          }}
        >
          <section
            className="modal modal-small"
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-modal-title"
          >
            <div className="modal-header">
              <h2 id="delete-modal-title">Hapus Ebook?</h2>

              <button
                className="close-btn"
                type="button"
                onClick={() => setConfirmDelete(null)}
                disabled={saving}
                aria-label="Tutup"
              >
                ×
              </button>
            </div>

            <div className="confirm-copy">
              Anda akan menghapus ebook{" "}
              <strong>{confirmDelete.title}</strong>.
              <br />
              <br />
              Penghapusan akan ditolak oleh server jika ebook sudah terkait
              dengan pesanan atau koleksi anggota. File PDF, HTML, dan gambar
              tidak ikut dihapus dari penyimpanan.
            </div>

            <div className="modal-footer">
              <button
                className="secondary-btn"
                type="button"
                onClick={() => setConfirmDelete(null)}
                disabled={saving}
              >
                Batal
              </button>

              <button
                className="danger-btn"
                type="button"
                onClick={() => void deleteEbook()}
                disabled={saving}
              >
                {saving ? "Memproses..." : "Ya, Hapus Ebook"}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}