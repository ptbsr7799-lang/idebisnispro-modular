
"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";

type ColumnInfo = {
  name: string;
  type: string;
  nullable: boolean;
  defaultValue: string | null;
  position: number;
};

type TableInfo = {
  name: string;
  columns: ColumnInfo[];
};

type ApiResponse = {
  success: boolean;
  message?: string;
  total?: number;
  data?: TableInfo[];
};

const PAGE_SIZE = 10;

const styles: Record<string, React.CSSProperties> = {
  page: {
    width: "100%",
    minWidth: 0,
    color: "#19372b",
    fontFamily: "Arial, Helvetica, sans-serif",
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 16,
    flexWrap: "wrap",
    marginBottom: 25,
  },
  heading: {
    flex: 1,
    minWidth: 0,
  },
  breadcrumb: {
    color: "#718078",
    fontSize: 12,
  },
  title: {
    fontSize: 26,
    lineHeight: 1.25,
    margin: "7px 0",
    overflowWrap: "anywhere",
  },
  subtitle: {
    color: "#718078",
    margin: 0,
    fontSize: 13,
    lineHeight: 1.6,
  },
  button: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    minHeight: 42,
    padding: "10px 14px",
    border: "1px solid #d7e2da",
    background: "white",
    color: "#19372b",
    borderRadius: 8,
    cursor: "pointer",
    textDecoration: "none",
    fontSize: 13,
    fontWeight: 700,
    whiteSpace: "nowrap",
  },
  primaryButton: {
    background: "#176b4d",
    borderColor: "#176b4d",
    color: "white",
  },
  stats: {
    display: "grid",
    gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
    gap: 15,
    marginBottom: 22,
  },
  stat: {
    minWidth: 0,
    padding: 21,
    background: "white",
    border: "1px solid #e2eae4",
    borderRadius: 12,
  },
  statLabel: {
    color: "#718078",
    fontSize: 13,
  },
  statValue: {
    marginTop: 10,
    fontSize: 28,
    fontWeight: 800,
    overflowWrap: "anywhere",
  },
  panel: {
    minWidth: 0,
    background: "white",
    border: "1px solid #e2eae4",
    borderRadius: 13,
    overflow: "hidden",
  },
  panelHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 16,
    flexWrap: "wrap",
    padding: 20,
    borderBottom: "1px solid #e8eee9",
  },
  panelHeading: {
    flex: 1,
    minWidth: 0,
  },
  panelTitle: {
    margin: 0,
    fontSize: 19,
  },
  search: {
    width: "min(100%, 320px)",
    minHeight: 42,
    padding: "10px 13px",
    border: "1px solid #d7e2da",
    borderRadius: 8,
    outlineColor: "#176b4d",
    fontSize: 14,
    boxSizing: "border-box",
  },
  tableWrap: {
    width: "100%",
    overflowX: "auto",
    WebkitOverflowScrolling: "touch",
  },
  table: {
    width: "100%",
    minWidth: 620,
    borderCollapse: "collapse",
    textAlign: "left",
    fontSize: 13,
  },
  th: {
    padding: "14px 18px",
    background: "#f3f7f4",
    color: "#64766c",
    fontSize: 11,
    textTransform: "uppercase",
    letterSpacing: "0.04em",
    whiteSpace: "nowrap",
  },
  td: {
    padding: "15px 18px",
    borderTop: "1px solid #edf1ee",
    verticalAlign: "middle",
  },
  tableName: {
    fontWeight: 750,
    overflowWrap: "anywhere",
  },
  badge: {
    display: "inline-block",
    padding: "6px 9px",
    borderRadius: 7,
    background: "#e8f4ed",
    color: "#176b4d",
    fontSize: 11,
    fontWeight: 700,
    whiteSpace: "nowrap",
  },
  message: {
    padding: 28,
    color: "#718078",
    textAlign: "center",
    lineHeight: 1.6,
  },
  error: {
    color: "#a52323",
    background: "#fff0f0",
    padding: 13,
    marginBottom: 16,
    borderRadius: 9,
    overflowWrap: "anywhere",
    fontSize: 13,
  },
};

export default function AdminDatabasePage() {
  const [tables, setTables] = useState<TableInfo[]>([]);
  const [search, setSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadTables = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/admin/database/tables", {
        cache: "no-store",
        credentials: "same-origin",
      });

      if (response.status === 401 || response.status === 403) {
        window.location.replace("/admin/login");
        return;
      }

      const result: ApiResponse = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Gagal memuat tabel.");
      }

      setTables(result.data ?? []);
      setCurrentPage(1);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Terjadi kesalahan saat memuat tabel."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTables();
  }, [loadTables]);

  const filteredTables = tables.filter((table) =>
    table.name.toLowerCase().includes(search.trim().toLowerCase())
  );

  const totalColumns = tables.reduce(
    (sum, table) => sum + table.columns.length,
    0
  );

  const totalPages = Math.max(
    1,
    Math.ceil(filteredTables.length / PAGE_SIZE)
  );

  const safeCurrentPage = Math.min(currentPage, totalPages);

  const paginatedTables = filteredTables.slice(
    (safeCurrentPage - 1) * PAGE_SIZE,
    safeCurrentPage * PAGE_SIZE
  );

  const startItem =
    filteredTables.length === 0
      ? 0
      : (safeCurrentPage - 1) * PAGE_SIZE + 1;

  const endItem = Math.min(
    safeCurrentPage * PAGE_SIZE,
    filteredTables.length
  );

  const visiblePageNumbers = Array.from(
    { length: totalPages },
    (_, index) => index + 1
  ).filter(
    (page) =>
      page === 1 ||
      page === totalPages ||
      Math.abs(page - safeCurrentPage) <= 1
  );

  function renderPagination() {
    return (
      <div className="db-pagination">
        <div className="db-pagination-info">
          Menampilkan <strong>{startItem}–{endItem}</strong> dari{" "}
          <strong>{filteredTables.length}</strong> tabel
        </div>

        <nav className="db-pagination-controls" aria-label="Navigasi halaman tabel">
          <button
            type="button"
            className="db-page-button"
            onClick={() =>
              setCurrentPage((page) => Math.max(1, page - 1))
            }
            disabled={safeCurrentPage <= 1}
          >
            ‹ Sebelumnya
          </button>

          <div className="db-page-numbers">
            {visiblePageNumbers.map((page, index) => {
              const previousPage = visiblePageNumbers[index - 1];
              const showEllipsis =
                previousPage !== undefined && page - previousPage > 1;

              return (
                <span className="db-page-number-group" key={page}>
                  {showEllipsis && (
                    <span className="db-page-ellipsis" aria-hidden="true">
                      …
                    </span>
                  )}

                  <button
                    type="button"
                    className={`db-page-number ${
                      page === safeCurrentPage ? "is-active" : ""
                    }`}
                    aria-label={`Halaman ${page}`}
                    aria-current={
                      page === safeCurrentPage ? "page" : undefined
                    }
                    onClick={() => setCurrentPage(page)}
                  >
                    {page}
                  </button>
                </span>
              );
            })}
          </div>

          <button
            type="button"
            className="db-page-button"
            onClick={() =>
              setCurrentPage((page) =>
                Math.min(totalPages, page + 1)
              )
            }
            disabled={safeCurrentPage >= totalPages}
          >
            Berikutnya ›
          </button>
        </nav>
      </div>
    );
  }

  return (
    <main className="db-page" style={styles.page}>
      <header className="db-header" style={styles.header}>
        <div className="db-heading" style={styles.heading}>
          <div style={styles.breadcrumb}>
            ADMINISTRATOR / MANAJEMEN DATABASE
          </div>

          <h1 className="db-title" style={styles.title}>
            Manajemen Database
          </h1>

          <p style={styles.subtitle}>
            Lihat daftar tabel dan struktur database IdeBisnisPro.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadTables()}
          disabled={loading}
          style={{
            ...styles.button,
            opacity: loading ? 0.7 : 1,
            cursor: loading ? "not-allowed" : "pointer",
          }}
        >
          {loading ? "Memuat..." : "↻ Muat Ulang"}
        </button>
      </header>

      {error && (
        <div role="alert" style={styles.error}>
          <div>{error}</div>

          <button
            type="button"
            style={{ ...styles.button, marginTop: 10 }}
            onClick={() => void loadTables()}
            disabled={loading}
          >
            Coba Lagi
          </button>
        </div>
      )}

      <section className="db-stats" style={styles.stats}>
        <article style={styles.stat}>
          <div style={styles.statLabel}>Total Tabel</div>
          <div style={styles.statValue}>{tables.length}</div>
        </article>

        <article style={styles.stat}>
          <div style={styles.statLabel}>Total Kolom</div>
          <div style={styles.statValue}>{totalColumns}</div>
        </article>

        <article style={styles.stat}>
          <div style={styles.statLabel}>Status Koneksi</div>

          <div
            style={{
              ...styles.statValue,
              fontSize: 20,
              color: loading
                ? "#718078"
                : error
                  ? "#a52323"
                  : "#176b4d",
            }}
          >
            {loading ? "Memuat..." : error ? "Bermasalah" : "Terhubung"}
          </div>
        </article>
      </section>

      <section className="db-panel" style={styles.panel}>
        <div className="db-panel-header" style={styles.panelHeader}>
          <div className="db-panel-heading" style={styles.panelHeading}>
            <h2 style={styles.panelTitle}>Daftar Tabel Database</h2>

            <p style={{ ...styles.subtitle, marginTop: 7 }}>
              Pilih tabel untuk melihat struktur dan data tabel.
            </p>
          </div>

          <input
            type="search"
            aria-label="Cari nama tabel"
            placeholder="Cari nama tabel..."
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setCurrentPage(1);
            }}
            style={styles.search}
          />
        </div>

        {loading ? (
          <div style={styles.message}>Memuat daftar tabel...</div>
        ) : error ? null : filteredTables.length === 0 ? (
          <div style={styles.message}>
            {search
              ? "Tidak ada tabel yang cocok dengan pencarian."
              : "Belum ada tabel yang ditemukan."}
          </div>
        ) : (
          <>
            <div className="db-table-wrap" style={styles.tableWrap}>
              <table style={styles.table}>
                <thead>
                  <tr>
                    <th style={styles.th}>Nama Tabel</th>
                    <th style={styles.th}>Jumlah Kolom</th>
                    <th style={styles.th}>Schema</th>
                    <th style={styles.th}>Aksi</th>
                  </tr>
                </thead>

                <tbody>
                  {paginatedTables.map((table) => (
                    <tr key={table.name} className="db-table-row">
                      <td style={styles.td}>
                        <strong style={styles.tableName}>
                          {table.name}
                        </strong>
                      </td>

                      <td style={styles.td}>
                        <span style={styles.badge}>
                          {table.columns.length} kolom
                        </span>
                      </td>

                      <td style={styles.td}>
                        <span style={styles.badge}>public</span>
                      </td>

                      <td style={styles.td}>
                        <Link
                          href={`/admin/database/${encodeURIComponent(table.name)}`}
                          style={{
                            ...styles.button,
                            ...styles.primaryButton,
                          }}
                        >
                          Detail Tabel →
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="db-mobile-cards">
              {paginatedTables.map((table) => (
                <article className="db-card" key={table.name}>
                  <div className="db-card-title">
                    <span style={styles.statLabel}>NAMA TABEL</span>
                    <strong>{table.name}</strong>
                  </div>

                  <div className="db-card-info">
                    <div>
                      <span style={styles.statLabel}>JUMLAH KOLOM</span>
                      <strong>{table.columns.length} kolom</strong>
                    </div>

                    <div>
                      <span style={styles.statLabel}>SCHEMA</span>
                      <strong>public</strong>
                    </div>
                  </div>

                  <Link
                    href={`/admin/database/${encodeURIComponent(table.name)}`}
                    className="db-detail-link"
                  >
                    Detail Tabel →
                  </Link>
                </article>
              ))}
            </div>

            {renderPagination()}
          </>
        )}

        <p
          style={{
            ...styles.subtitle,
            padding: "0 20px 18px",
            fontSize: 11,
          }}
        >
          Total {filteredTables.length} dari {tables.length} tabel ditemukan.
        </p>
      </section>

      <style jsx global>{`
        .db-page,
        .db-page * {
          box-sizing: border-box;
        }

        .db-page {
          width: 100%;
          min-width: 0;
        }

        .db-heading {
          overflow-wrap: anywhere;
        }

        .db-mobile-cards {
          display: none;
        }

        .db-table-row:hover {
          background: #f8fbf9;
        }

        .db-detail-link {
          display: flex;
          align-items: center;
          justify-content: center;
          width: 100%;
          min-height: 42px;
          padding: 10px;
          border-radius: 8px;
          background: #176b4d;
          color: white;
          text-decoration: none;
          font-size: 13px;
          font-weight: 700;
        }

        .db-detail-link:hover {
          background: #12583f;
        }

        .db-pagination {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 14px;
          padding: 17px 20px;
          border-top: 1px solid #e8eee9;
          background: #fff;
        }

        .db-pagination-info {
          color: #718078;
          font-size: 12px;
          line-height: 1.6;
        }

        .db-pagination-info strong {
          color: #19372b;
        }

        .db-pagination-controls {
          display: flex;
          align-items: center;
          justify-content: flex-end;
          flex-wrap: wrap;
          gap: 7px;
        }

        .db-page-button,
        .db-page-number {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          min-height: 36px;
          border: 1px solid #d7e2da;
          border-radius: 7px;
          background: #fff;
          color: #19372b;
          font-size: 12px;
          font-weight: 600;
          cursor: pointer;
        }

        .db-page-button {
          padding: 8px 11px;
        }

        .db-page-number {
          width: 36px;
          padding: 7px;
        }

        .db-page-number.is-active {
          border-color: #176b4d;
          background: #176b4d;
          color: #fff;
        }

        .db-page-button:hover:not(:disabled),
        .db-page-number:hover:not(.is-active) {
          background: #e8f4ed;
          border-color: #b8d5c3;
        }

        .db-page-button:disabled {
          opacity: 0.4;
          cursor: not-allowed;
        }

        .db-page-numbers,
        .db-page-number-group {
          display: inline-flex;
          align-items: center;
          gap: 5px;
        }

        .db-page-ellipsis {
          color: #718078;
          padding: 0 2px;
        }

        @media (max-width: 768px) {
          .db-header {
            display: flex !important;
            flex-direction: column;
            align-items: stretch !important;
            gap: 12px !important;
            margin-bottom: 16px !important;
          }

          .db-heading > div:first-child {
            display: none;
          }

          .db-title {
            font-size: 22px !important;
            line-height: 1.3;
            margin: 4px 0 !important;
          }

          .db-heading p {
            font-size: 12px !important;
          }

          .db-header > button {
            width: 100%;
          }

          .db-stats {
            grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
            gap: 10px !important;
            margin-bottom: 16px !important;
          }

          .db-stats article {
            min-width: 0;
            padding: 14px !important;
          }

          .db-stats article:last-child {
            grid-column: 1 / -1;
          }

          .db-panel {
            border-radius: 11px !important;
          }

          .db-panel-header {
            display: flex !important;
            flex-direction: column;
            align-items: stretch !important;
            gap: 12px !important;
            padding: 15px !important;
          }

          .db-panel-heading h2 {
            font-size: 18px !important;
          }

          .db-panel-heading p {
            font-size: 12px !important;
          }

          .db-panel-header input {
            width: 100% !important;
            min-height: 44px;
          }

          .db-table-wrap {
            display: none !important;
          }

          .db-mobile-cards {
            display: grid;
            gap: 12px;
            padding: 14px;
          }

          .db-card {
            min-width: 0;
            padding: 14px;
            border: 1px solid #e2eae4;
            border-radius: 11px;
            background: white;
          }

          .db-card-title,
          .db-card-info > div {
            display: grid;
            gap: 6px;
            min-width: 0;
          }

          .db-card-title strong {
            font-size: 15px;
            overflow-wrap: anywhere;
          }

          .db-card-info {
            display: grid;
            grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
            gap: 12px;
            margin: 14px 0;
            padding: 13px 0;
            border-top: 1px solid #edf1ee;
            border-bottom: 1px solid #edf1ee;
            font-size: 12px;
          }

          .db-card-info strong {
            overflow-wrap: anywhere;
          }

          .db-pagination {
            align-items: flex-start;
            flex-direction: column;
            padding: 15px;
          }

          .db-pagination-controls {
            width: 100%;
            justify-content: space-between;
            gap: 5px;
          }

          .db-page-button {
            padding: 8px;
            font-size: 11px;
          }

          .db-page-numbers {
            gap: 3px;
          }

          .db-page-number-group {
            gap: 3px;
          }

          .db-page-number {
            width: 30px;
            min-height: 34px;
          }
        }

        @media (max-width: 380px) {
          .db-stats {
            grid-template-columns: minmax(0, 1fr) !important;
          }

          .db-stats article:last-child {
            grid-column: auto;
          }

          .db-card {
            padding: 11px;
          }

          .db-pagination-controls {
            gap: 4px;
          }

          .db-page-button {
            padding: 7px 6px;
          }

          .db-page-number {
            width: 27px;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .db-detail-link {
            transition: none;
          }
        }
      `}</style>
    </main>
  );
}
