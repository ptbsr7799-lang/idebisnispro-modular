"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";

type ColumnInfo = {
  name: string;
  type: string;
  nullable: boolean;
  defaultValue: string | null;
  position: number;
};

type PaginationInfo = {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
};

type TableResponse = {
  success: boolean;
  message?: string;
  table?: string;
  columns?: ColumnInfo[];
  data?: Record<string, unknown>[];
  pagination?: PaginationInfo;
};

function displayValue(value: unknown): string {
  if (value === null || value === undefined) return "NULL";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

export default function DatabaseTableDetailPage() {
  const params = useParams<{ tableName: string }>();
  const router = useRouter();

  const tableName = decodeURIComponent(
    String(params.tableName ?? "")
  );

  const [result, setResult] = useState<TableResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [search, setSearch] = useState("");

  const loadTable = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch(
        `/api/admin/database/${encodeURIComponent(tableName)}?page=${page}&pageSize=${pageSize}`,
        {
          method: "GET",
          cache: "no-store",
        }
      );

      const json = (await response.json()) as TableResponse;

      if (response.status === 401 || response.status === 403) {
        router.replace("/admin/login");
        return;
      }

      if (!response.ok || !json.success) {
        throw new Error(
          json.message || "Gagal memuat detail tabel."
        );
      }

      setResult(json);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Terjadi kesalahan saat memuat tabel."
      );
    } finally {
      setLoading(false);
    }
  }, [tableName, page, pageSize, router]);

  useEffect(() => {
    void loadTable();
  }, [loadTable]);

  const columns = result?.columns ?? [];
  const rows = result?.data ?? [];
  const pagination = result?.pagination;

  const filteredRows = rows.filter((row) => {
    if (!search.trim()) return true;

    const query = search.toLowerCase();

    return Object.values(row).some((value) =>
      displayValue(value).toLowerCase().includes(query)
    );
  });

  return (
    <main className="db-detail">
      <style jsx>{`
        .db-detail {
          width: 100%;
          min-width: 0;
          color: #142b25;
        }

        .db-detail * {
          box-sizing: border-box;
        }

        .db-head {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 16px;
          flex-wrap: wrap;
          margin-bottom: 24px;
        }

        .db-title {
          margin: 0;
          font-size: 26px;
          line-height: 1.3;
          overflow-wrap: anywhere;
        }

        .db-subtitle {
          margin: 8px 0 0;
          color: #64756e;
          font-size: 14px;
        }

        .db-actions {
          display: flex;
          gap: 8px;
          flex-wrap: wrap;
        }

        .db-button {
          border: 1px solid #dce6df;
          border-radius: 9px;
          padding: 10px 14px;
          background: #fff;
          color: #234b3a;
          font-size: 13px;
          font-weight: 600;
          cursor: pointer;
        }

        .db-button.primary {
          background: #176b4d;
          border-color: #176b4d;
          color: #fff;
        }

        .db-card {
          margin-bottom: 22px;
          border: 1px solid #e4ebe6;
          border-radius: 14px;
          background: #fff;
          overflow: hidden;
          box-shadow: 0 5px 20px rgba(24, 52, 39, 0.04);
        }

        .db-card-head {
          padding: 18px 20px;
          border-bottom: 1px solid #e8eee9;
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 12px;
          flex-wrap: wrap;
        }

        .db-card-head h2 {
          margin: 0;
          font-size: 16px;
        }

        .db-muted {
          color: #64756e;
          font-size: 12px;
        }

        .db-table-wrap {
          width: 100%;
          overflow-x: auto;
        }

        .db-table {
          width: 100%;
          border-collapse: collapse;
          font-size: 13px;
          min-width: 650px;
        }

        .db-table th,
        .db-table td {
          padding: 12px 15px;
          border-bottom: 1px solid #edf1ee;
          text-align: left;
          vertical-align: top;
        }

        .db-table th {
          color: #52675c;
          background: #f7faf8;
          font-weight: 700;
          white-space: nowrap;
        }

        .db-table td {
          overflow-wrap: anywhere;
          max-width: 420px;
        }

        .db-table tr:last-child td {
          border-bottom: 0;
        }

        .db-pill {
          display: inline-block;
          padding: 4px 8px;
          border-radius: 20px;
          font-size: 11px;
          font-weight: 700;
          background: #e8f4ed;
          color: #176b4d;
        }

        .db-pill.no {
          background: #fff1e5;
          color: #a45c1b;
        }

        .db-toolbar {
          display: flex;
          gap: 12px;
          flex-wrap: wrap;
          align-items: center;
          padding: 15px 20px;
          border-bottom: 1px solid #edf1ee;
        }

        .db-search,
        .db-select {
          min-height: 40px;
          border: 1px solid #dce6df;
          border-radius: 8px;
          padding: 9px 12px;
          background: #fff;
          color: #142b25;
          font-size: 13px;
        }

        .db-search {
          flex: 1;
          min-width: 180px;
        }

        .db-pagination {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          flex-wrap: wrap;
          padding: 15px 20px;
          border-top: 1px solid #edf1ee;
        }

        .db-pager {
          display: flex;
          align-items: center;
          gap: 8px;
        }

        .db-message {
          margin-bottom: 18px;
          padding: 14px 16px;
          border-radius: 10px;
          background: #fff1f0;
          color: #a52b23;
          font-size: 14px;
        }

        .db-empty {
          padding: 32px 20px;
          color: #64756e;
          text-align: center;
          font-size: 14px;
        }

        .db-mobile-rows {
          display: none;
        }

        @media (max-width: 700px) {
          .db-title {
            font-size: 22px;
          }

          .db-card-head,
          .db-toolbar,
          .db-pagination {
            padding: 14px;
          }

          .db-table-wrap {
            display: none;
          }

          .db-mobile-rows {
            display: grid;
          }

          .db-mobile-row {
            min-width: 0;
            padding: 14px;
            border-bottom: 1px solid #edf1ee;
          }

          .db-mobile-row:last-child {
            border-bottom: 0;
          }

          .db-mobile-field {
            display: grid;
            grid-template-columns: minmax(90px, 36%) minmax(0, 1fr);
            gap: 10px;
            padding: 6px 0;
            font-size: 12px;
          }

          .db-mobile-field strong {
            color: #64756e;
            overflow-wrap: anywhere;
          }

          .db-mobile-field span {
            overflow-wrap: anywhere;
          }

          .db-pager {
            width: 100%;
            justify-content: space-between;
          }
        }
      `}</style>

      <header className="db-head">
        <div>
          <h1 className="db-title">Detail Tabel Database</h1>
          <p className="db-subtitle">
            Schema: public / Tabel: <strong>{tableName}</strong>
          </p>
        </div>

        <div className="db-actions">
          <button
            type="button"
            className="db-button"
            onClick={() => router.push("/admin/database")}
          >
            ← Daftar Tabel
          </button>

          <button
            type="button"
            className="db-button primary"
            onClick={() => void loadTable()}
            disabled={loading}
          >
            {loading ? "Memuat..." : "↻ Muat Ulang"}
          </button>
        </div>
      </header>

      {error && <div className="db-message">{error}</div>}

      <section className="db-card">
        <div className="db-card-head">
          <h2>Struktur Kolom</h2>
          <span className="db-muted">
            {columns.length} kolom ditemukan
          </span>
        </div>

        {loading && !result ? (
          <div className="db-empty">Memuat struktur tabel...</div>
        ) : columns.length === 0 ? (
          <div className="db-empty">
            Struktur kolom tidak tersedia.
          </div>
        ) : (
          <div className="db-table-wrap">
            <table className="db-table">
              <thead>
                <tr>
                  <th>Posisi</th>
                  <th>Nama Kolom</th>
                  <th>Tipe Data</th>
                  <th>Nullable</th>
                  <th>Default</th>
                </tr>
              </thead>
              <tbody>
                {columns.map((column) => (
                  <tr key={column.name}>
                    <td>{column.position}</td>
                    <td><strong>{column.name}</strong></td>
                    <td>{column.type}</td>
                    <td>
                      <span
                        className={`db-pill${column.nullable ? "" : " no"}`}
                      >
                        {column.nullable ? "YES" : "NO"}
                      </span>
                    </td>
                    <td>{column.defaultValue ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="db-mobile-rows">
          {columns.map((column) => (
            <div className="db-mobile-row" key={column.name}>
              <div className="db-mobile-field">
                <strong>Nama Kolom</strong>
                <span>{column.name}</span>
              </div>
              <div className="db-mobile-field">
                <strong>Tipe Data</strong>
                <span>{column.type}</span>
              </div>
              <div className="db-mobile-field">
                <strong>Nullable</strong>
                <span>{column.nullable ? "YES" : "NO"}</span>
              </div>
              <div className="db-mobile-field">
                <strong>Default</strong>
                <span>{column.defaultValue ?? "—"}</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="db-card">
        <div className="db-card-head">
          <h2>Isi Data Tabel</h2>
          <span className="db-muted">
            {pagination
              ? `${pagination.total.toLocaleString("id-ID")} baris total`
              : "Data tabel"}
          </span>
        </div>

        <div className="db-toolbar">
          <input
            className="db-search"
            type="search"
            placeholder="Cari pada data halaman ini..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />

          <select
            className="db-select"
            value={pageSize}
            onChange={(event) => {
              setPageSize(Number(event.target.value));
              setPage(1);
            }}
            aria-label="Jumlah baris per halaman"
          >
            <option value={10}>10 baris</option>
            <option value={20}>20 baris</option>
            <option value={50}>50 baris</option>
            <option value={100}>100 baris</option>
          </select>
        </div>

        {loading && !result ? (
          <div className="db-empty">Memuat data tabel...</div>
        ) : filteredRows.length === 0 ? (
          <div className="db-empty">
            {search
              ? "Tidak ada data yang cocok pada halaman ini."
              : "Tabel belum memiliki data."}
          </div>
        ) : (
          <>
            <div className="db-table-wrap">
              <table className="db-table">
                <thead>
                  <tr>
                    {columns.map((column) => (
                      <th key={column.name}>{column.name}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filteredRows.map((row, index) => (
                    <tr key={index}>
                      {columns.map((column) => (
                        <td key={column.name}>
                          {displayValue(row[column.name])}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="db-mobile-rows">
              {filteredRows.map((row, index) => (
                <div className="db-mobile-row" key={index}>
                  {columns.map((column) => (
                    <div className="db-mobile-field" key={column.name}>
                      <strong>{column.name}</strong>
                      <span>{displayValue(row[column.name])}</span>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </>
        )}

        <div className="db-pagination">
          <span className="db-muted">
            {pagination
              ? `Halaman ${pagination.page} dari ${pagination.totalPages}`
              : "Menunggu data"}
          </span>

          <div className="db-pager">
            <button
              type="button"
              className="db-button"
              disabled={loading || !pagination || pagination.page <= 1}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
            >
              ← Sebelumnya
            </button>

            <button
              type="button"
              className="db-button"
              disabled={
                loading ||
                !pagination ||
                pagination.page >= pagination.totalPages
              }
              onClick={() =>
                setPage((current) =>
                  Math.min(pagination?.totalPages ?? current, current + 1)
                )
              }
            >
              Berikutnya →
            </button>
          </div>
        </div>
      </section>
    </main>
  );
}
