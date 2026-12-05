
"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

type Article = {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  category: string;
  imageUrl: string | null;
  publishedAt: string;
  likesCount: number;
  viewsCount: number;
};

type ArticleResponse = {
  success: boolean;
  data: Article[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
};

const categories = [
  { value: "", label: "Semua kategori" },
  { value: "PASAR_SAHAM", label: "Pasar Saham" },
  { value: "HARGA_SEMBAKO", label: "Harga Sembako" },
  { value: "RESEP_MASAKAN", label: "Resep Masakan" },
  { value: "EDUKASI", label: "Edukasi" },
  { value: "DUNIA_USAHA", label: "Dunia Usaha" },
];

function formatDate(date: string) {
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(date));
}

export default function ArtikelPage() {
  const [articles, setArticles] = useState<Article[]>([]);
  const [category, setCategory] = useState("");
  const [search, setSearch] = useState("");
  const [submittedSearch, setSubmittedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadArticles = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: "9",
      });

      if (category) params.set("category", category);
      if (submittedSearch) params.set("q", submittedSearch);

      const response = await fetch(`/api/articles?${params.toString()}`, {
        cache: "no-store",
      });

      const result = (await response.json()) as ArticleResponse;

      if (!response.ok || !result.success) {
        throw new Error("Artikel gagal dimuat.");
      }

      setArticles(result.data);
      setTotal(result.pagination.total);
      setTotalPages(Math.max(1, result.pagination.totalPages));
    } catch {
      setError("Artikel belum dapat dimuat. Silakan coba kembali.");
    } finally {
      setLoading(false);
    }
  }, [page, category, submittedSearch]);

  useEffect(() => {
    void loadArticles();
  }, [loadArticles]);

  function handleSearch(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(1);
    setSubmittedSearch(search.trim());
  }

  return (
    <main className="article-page">
      <section className="article-hero">
        <div className="article-container">
          <span className="article-eyebrow">WAWASAN DAN INSPIRASI BISNIS</span>
          <h1>
            Artikel untuk <span>mengembangkan bisnis</span> Anda
          </h1>
          <p>
            Temukan wawasan usaha, edukasi keuangan, informasi pasar, dan
            inspirasi praktis untuk membantu Anda mengambil keputusan bisnis.
          </p>

          <form className="article-search" onSubmit={handleSearch}>
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Cari artikel yang Anda butuhkan..."
              aria-label="Cari artikel"
              maxLength={100}
            />
            <button type="submit">Cari Artikel</button>
          </form>
        </div>
      </section>

      <section className="article-content-section">
        <div className="article-container">
          <div className="article-section-heading">
            <div>
              <span className="article-eyebrow">KATALOG ARTIKEL</span>
              <h2>Jelajahi Artikel</h2>
              <p>
                {total} artikel tersedia untuk menambah wawasan Anda.
              </p>
            </div>

            <label className="article-filter">
              <span>Filter kategori</span>
              <select
                value={category}
                onChange={(event) => {
                  setCategory(event.target.value);
                  setPage(1);
                }}
              >
                {categories.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {error && (
            <div className="article-message article-error">
              {error}
              <button type="button" onClick={() => void loadArticles()}>
                Coba lagi
              </button>
            </div>
          )}

          {loading ? (
            <div className="article-message">Memuat artikel...</div>
          ) : articles.length === 0 ? (
            <div className="article-empty">
              <h3>Artikel belum ditemukan</h3>
              <p>
                Coba kata kunci lain atau pilih kategori yang berbeda.
              </p>
            </div>
          ) : (
            <div className="article-grid">
              {articles.map((article) => (
                <article className="article-card" key={article.id}>
                  <Link
                    href={`/artikel/${encodeURIComponent(article.slug)}`}
                    className="article-card-image"
                    aria-label={`Baca ${article.title}`}
                  >
                    {article.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={article.imageUrl}
                        alt={article.title}
                        loading="lazy"
                      />
                    ) : (
                      <div className="article-image-placeholder">
                        <span>IDE BISNIS PRO</span>
                        <strong>Wawasan untuk Bisnis Anda</strong>
                      </div>
                    )}
                    <span className="article-category">
                      {categories.find((item) => item.value === article.category)
                        ?.label ?? article.category}
                    </span>
                  </Link>

                  <div className="article-card-body">
                    <time dateTime={article.publishedAt}>
                      {formatDate(article.publishedAt)}
                    </time>

                    <h3>
                      <Link
                        href={`/artikel/${encodeURIComponent(article.slug)}`}
                      >
                        {article.title}
                      </Link>
                    </h3>

                    <p>{article.excerpt}</p>

                    <div className="article-card-footer">
                      <span>♡ {article.likesCount} suka</span>
                      <span>◉ {article.viewsCount} kunjungan</span>
                    </div>

                    <Link
                      className="article-read-more"
                      href={`/artikel/${encodeURIComponent(article.slug)}`}
                    >
                      Baca selengkapnya <span aria-hidden="true">→</span>
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          )}

          {!loading && totalPages > 1 && (
            <nav className="article-pagination" aria-label="Halaman artikel">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((current) => current - 1)}
              >
                ← Sebelumnya
              </button>

              <span>
                Halaman {page} dari {totalPages}
              </span>

              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((current) => current + 1)}
              >
                Berikutnya →
              </button>
            </nav>
          )}
        </div>
      </section>

      <style jsx>{`
        .article-page {
          --article-ink: #142b25;
          --article-green: #176b4d;
          --article-muted: #64756e;
          --article-line: #e4ebe6;
          color: var(--article-ink);
          background: #fbfcfa;
          min-height: 100vh;
        }

        .article-container {
          width: min(1160px, calc(100% - 40px));
          margin: 0 auto;
        }

        .article-hero {
          padding: 76px 0 68px;
          background:
            radial-gradient(ellipse at 85% 15%, #dcefe3 0, transparent 38%),
            linear-gradient(135deg, #f2f8f3, #fbfcfa 65%);
          border-bottom: 1px solid var(--article-line);
        }

        .article-eyebrow {
          display: inline-block;
          color: var(--article-green);
          font-size: 12px;
          font-weight: 800;
          letter-spacing: 1.5px;
        }

        .article-hero h1 {
          max-width: 780px;
          margin: 18px 0;
          font-size: clamp(34px, 5vw, 58px);
          line-height: 1.12;
          letter-spacing: -1.8px;
        }

        .article-hero h1 span {
          color: var(--article-green);
        }

        .article-hero p {
          max-width: 680px;
          color: var(--article-muted);
          font-size: 17px;
          line-height: 1.8;
        }

        .article-search {
          display: flex;
          gap: 10px;
          max-width: 680px;
          margin-top: 28px;
          padding: 7px;
          background: white;
          border: 1px solid var(--article-line);
          border-radius: 14px;
          box-shadow: 0 8px 28px #142b250d;
        }

        .article-search input {
          flex: 1;
          min-width: 0;
          padding: 12px;
          color: var(--article-ink);
          border: 0;
          outline: none;
          background: transparent;
        }

        .article-search button,
        .article-pagination button {
          border: 0;
          border-radius: 9px;
          padding: 12px 19px;
          color: white;
          background: var(--article-green);
          font-weight: 700;
          cursor: pointer;
        }

        .article-content-section {
          padding: 58px 0 80px;
        }

        .article-section-heading {
          display: flex;
          justify-content: space-between;
          align-items: end;
          gap: 24px;
          margin-bottom: 28px;
        }

        .article-section-heading h2 {
          margin: 8px 0;
          font-size: clamp(26px, 3vw, 36px);
          letter-spacing: -0.7px;
        }

        .article-section-heading p {
          margin: 0;
          color: var(--article-muted);
        }

        .article-filter {
          display: grid;
          gap: 8px;
          min-width: 210px;
          color: var(--article-muted);
          font-size: 13px;
        }

        .article-filter select {
          width: 100%;
          padding: 12px;
          color: var(--article-ink);
          border: 1px solid var(--article-line);
          border-radius: 10px;
          background: white;
        }

        .article-grid {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 24px;
        }

        .article-card {
          overflow: hidden;
          border: 1px solid var(--article-line);
          border-radius: 17px;
          background: white;
          box-shadow: 0 8px 24px #142b2508;
          transition: transform 0.2s, box-shadow 0.2s;
        }

        .article-card:hover {
          transform: translateY(-4px);
          box-shadow: 0 14px 34px #142b2512;
        }

        .article-card-image {
          position: relative;
          display: flex;
          overflow: hidden;
          align-items: center;
          justify-content: center;
          aspect-ratio: 16 / 9;
          color: var(--article-green);
          text-decoration: none;
          background: linear-gradient(135deg, #e2f2e7, #f5f8f4);
        }

        .article-card-image img {
          width: 100%;
          height: 100%;
          object-fit: cover;
        }

        .article-image-placeholder {
          display: grid;
          gap: 9px;
          padding: 24px;
          text-align: center;
        }

        .article-image-placeholder span {
          font-size: 11px;
          font-weight: 800;
          letter-spacing: 2px;
        }

        .article-image-placeholder strong {
          font-size: 20px;
          line-height: 1.4;
        }

        .article-category {
          position: absolute;
          bottom: 12px;
          left: 12px;
          padding: 7px 10px;
          color: #14543c;
          background: #ffffffed;
          border-radius: 7px;
          font-size: 11px;
          font-weight: 800;
        }

        .article-card-body {
          padding: 21px;
        }

        .article-card-body time {
          color: var(--article-muted);
          font-size: 12px;
        }

        .article-card-body h3 {
          margin: 12px 0;
          font-size: 19px;
          line-height: 1.45;
        }

        .article-card-body h3 a {
          color: var(--article-ink);
          text-decoration: none;
        }

        .article-card-body h3 a:hover {
          color: var(--article-green);
        }

        .article-card-body > p {
          min-height: 76px;
          margin: 0;
          color: var(--article-muted);
          font-size: 14px;
          line-height: 1.7;
        }

        .article-card-footer {
          display: flex;
          flex-wrap: wrap;
          gap: 14px;
          margin-top: 19px;
          padding: 14px 0;
          border-top: 1px solid var(--article-line);
          color: var(--article-muted);
          font-size: 12px;
        }

        .article-read-more {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          color: var(--article-green);
          font-size: 14px;
          font-weight: 800;
          text-decoration: none;
        }

        .article-read-more:hover {
          text-decoration: underline;
        }

        .article-message,
        .article-empty {
          padding: 38px 20px;
          text-align: center;
          border: 1px solid var(--article-line);
          border-radius: 14px;
          background: white;
          color: var(--article-muted);
        }

        .article-error {
          color: #9f2424;
        }

        .article-error button {
          margin-left: 12px;
          padding: 8px 12px;
          border: 1px solid currentColor;
          border-radius: 8px;
          background: white;
          cursor: pointer;
        }

        .article-empty h3 {
          color: var(--article-ink);
        }

        .article-pagination {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 20px;
          margin-top: 36px;
          font-size: 13px;
        }

        .article-pagination button:disabled {
          opacity: 0.4;
          cursor: not-allowed;
        }

        @media (max-width: 900px) {
          .article-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }

        @media (max-width: 600px) {
          .article-container {
            width: min(100% - 28px, 1160px);
          }

          .article-hero {
            padding: 48px 0;
          }

          .article-hero h1 {
            letter-spacing: -1px;
          }

          .article-hero p {
            font-size: 15px;
          }

          .article-search {
            flex-direction: column;
          }

          .article-search button {
            width: 100%;
          }

          .article-content-section {
            padding: 38px 0 54px;
          }

          .article-section-heading {
            align-items: stretch;
            flex-direction: column;
          }

          .article-filter {
            width: 100%;
          }

          .article-grid {
            grid-template-columns: minmax(0, 1fr);
            gap: 18px;
          }

          .article-card-body > p {
            min-height: auto;
          }

          .article-pagination {
            flex-wrap: wrap;
            gap: 10px;
          }

          .article-pagination button {
            padding: 10px 12px;
          }
        }
      `}</style>
    </main>
  );
}
