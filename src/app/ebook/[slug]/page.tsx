import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import sanitizeHtml from "sanitize-html";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{ slug: string }>;
};

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL || "https://idebisnispro.com";

function formatRupiah(value: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(value);
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getDescriptionHtml(value: string) {
  const description = value.trim();
  if (!description) return "";

  // Deskripsi lama berbentuk teks biasa tetap ditampilkan sebagai paragraf.
  const looksLikeHtml = /<\/?[a-z][\w:-]*(?:\s[^<>]*)?>/i.test(description);
  const html = looksLikeHtml
    ? description
    : description
        .split(/\n\s*\n/)
        .map((paragraph) => `<p>${escapeHtml(paragraph).replace(/\n/g, "<br />")}</p>`)
        .join("");

  return sanitizeHtml(html, {
    allowedTags: [
      "p", "br", "strong", "b", "em", "i", "u", "s", "del",
      "h2", "h3", "h4", "ul", "ol", "li", "blockquote", "a",
      "img", "hr", "table", "thead", "tbody", "tr", "th", "td",
    ],
    allowedAttributes: {
      a: ["href", "target", "rel"],
      img: ["src", "alt", "title", "width", "height"],
      th: ["colspan", "rowspan"],
      td: ["colspan", "rowspan"],
    },
    allowedSchemes: ["http", "https", "mailto"],
    transformTags: {
      a: sanitizeHtml.simpleTransform(
        "a",
        { target: "_blank", rel: "noopener noreferrer nofollow" },
        true
      ),
    },
  });
}

function getPlainDescription(value: string) {
  return sanitizeHtml(value, { allowedTags: [], allowedAttributes: {} })
    .replace(/\s+/g, " ")
    .trim();
}

function getCategoryName(
  category: string,
  categoryInfo?: { name: string } | null
) {
  if (categoryInfo?.name) return categoryInfo.name;

  const categories: Record<string, string> = {
    UMUM: "Umum",
    LEVEL_1_PEMULA: "Level 1: Pemula",
    LEVEL_2_AUTOPILOT: "Level 2: Autopilot",
    LEVEL_3_EKSPANSI: "Level 3: Ekspansi",
    LEVEL_4_IPO: "Level 4: Go to IPO",
  };

  return categories[category] || category.replaceAll("_", " ");
}

async function getEbook(slug: string) {
  return prisma.ebook.findUnique({
    where: { slug },
    include: {
      categoryInfo: {
        select: { name: true },
      },
    },
  });
}

async function getBundleProducts(ebook: {
  productType: string;
  bundleProductIds: string[];
}) {
  if (ebook.productType !== "BUNDLE" || ebook.bundleProductIds.length === 0) {
    return [];
  }

  const products = await prisma.ebook.findMany({
    where: { id: { in: ebook.bundleProductIds } },
    select: {
      id: true,
      title: true,
      slug: true,
      coverUrl: true,
    },
  });

  const productMap = new Map(products.map((product) => [product.id, product]));
  // Ikuti urutan pilihan produk yang ditetapkan Admin.
  return ebook.bundleProductIds
    .map((id) => productMap.get(id))
    .filter((product): product is (typeof products)[number] => Boolean(product));
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const ebook = await getEbook(slug);

  if (!ebook) {
    return {
      title: "Ebook Tidak Ditemukan | IdeBisnisPro",
      robots: { index: false, follow: false },
    };
  }

  const description =
    ebook.description?.trim().slice(0, 160) ||
    `Pelajari lebih lanjut tentang ${ebook.title} melalui IdeBisnisPro.`;

  const canonicalUrl = `${SITE_URL}/ebook/${encodeURIComponent(ebook.slug)}`;

  return {
    title: `${ebook.title} | IdeBisnisPro`,
    description,
    alternates: { canonical: canonicalUrl },
    openGraph: {
      title: ebook.title,
      description,
      url: canonicalUrl,
      siteName: "IdeBisnisPro",
      type: "website",
      locale: "id_ID",
      images: ebook.coverUrl
        ? [{ url: ebook.coverUrl, alt: ebook.title }]
        : [],
    },
    twitter: {
      card: "summary_large_image",
      title: ebook.title,
      description,
      images: ebook.coverUrl ? [ebook.coverUrl] : [],
    },
  };
}

export default async function EbookLandingPage({ params }: PageProps) {
  const { slug } = await params;
  const ebook = await getEbook(slug);

  if (!ebook) notFound();

  const bundleProducts = await getBundleProducts(ebook);
  const descriptionHtml = getDescriptionHtml(ebook.description || "");
  const descriptionText = getPlainDescription(ebook.description || "");

  const originalPrice = Number(ebook.price || 0);
  const discountPrice =
    ebook.discountPrice == null ? null : Number(ebook.discountPrice);

  const hasDiscount =
    discountPrice !== null &&
    discountPrice > 0 &&
    discountPrice < originalPrice;

  const finalPrice = ebook.isFree
    ? 0
    : hasDiscount
      ? discountPrice
      : originalPrice;

  const categoryName = getCategoryName(
    ebook.category,
    ebook.categoryInfo
  );

  const canonicalUrl = `${SITE_URL}/ebook/${encodeURIComponent(ebook.slug)}`;

  const purchaseUrl = ebook.isFree
  ? `/?ebook=${encodeURIComponent(ebook.slug)}&action=buy`
  : `/checkout/ebook/${encodeURIComponent(ebook.slug)}`;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Book",
    name: ebook.title,
    description: ebook.description,
    image: ebook.coverUrl,
    url: canonicalUrl,
    inLanguage: "id",
    publisher: {
      "@type": "Organization",
      name: "IdeBisnisPro",
      url: SITE_URL,
    },
    offers: {
      "@type": "Offer",
      url: canonicalUrl,
      priceCurrency: "IDR",
      price: finalPrice,
      availability: "https://schema.org/InStock",
    },
  };

  const relatedEbooks = await prisma.ebook.findMany({
    where: {
      id: { not: ebook.id },
      category: ebook.category,
    },
    select: {
      id: true,
      title: true,
      slug: true,
      coverUrl: true,
      price: true,
      discountPrice: true,
      isFree: true,
    },
    orderBy: { createdAt: "desc" },
    take: 3,
  });

  return (
    <main className="ebook-landing">
      <style>{`
        .ebook-landing {
          min-height: 100vh;
          color: #172033;
          background: #f8fafc;
          font-family: Arial, Helvetica, sans-serif;
        }
        .ebook-landing * { box-sizing: border-box; }
        .ebook-container {
          width: min(1120px, calc(100% - 40px));
          margin: 0 auto;
        }
        .ebook-header {
          background: #fff;
          border-bottom: 1px solid #e8edf5;
        }
        .ebook-header-inner {
          min-height: 72px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
        }
        .ebook-brand {
          color: #2563eb;
          font-size: 21px;
          font-weight: 900;
          text-decoration: none;
          letter-spacing: -.7px;
        }
        .ebook-header-link {
          color: #475569;
          font-size: 14px;
          font-weight: 700;
          text-decoration: none;
        }
        .ebook-hero {
          padding: 68px 0;
          color: white;
          background:
            radial-gradient(circle at 85% 15%, rgba(245,158,11,.22), transparent 28%),
            linear-gradient(135deg, #153e9b 0%, #2563eb 55%, #1d4ed8 100%);
        }
        .ebook-hero-grid {
          display: grid;
          grid-template-columns: minmax(0, 1.1fr) minmax(260px, .7fr);
          align-items: center;
          gap: 56px;
        }
        .ebook-category {
          display: inline-flex;
          padding: 8px 13px;
          border: 1px solid rgba(255,255,255,.28);
          border-radius: 999px;
          color: #fff;
          background: rgba(255,255,255,.12);
          font-size: 12px;
          font-weight: 800;
        }
        .ebook-hero h1 {
          margin: 20px 0 16px;
          color: #fff;
          font-size: clamp(32px, 5vw, 52px);
          line-height: 1.13;
          letter-spacing: -1.6px;
          font-weight: 900;
        }
        .ebook-hero-description {
          max-width: 650px;
          color: #e5edff;
          font-size: 17px;
          line-height: 1.8;
          white-space: pre-line;
        }
        .ebook-cover-wrap {
          width: 100%;
          max-width: 350px;
          justify-self: center;
          padding: 12px;
          border: 1px solid rgba(255,255,255,.25);
          border-radius: 22px;
          background: rgba(255,255,255,.12);
          box-shadow: 0 25px 65px rgba(4,20,65,.3);
        }
        .ebook-cover {
          display: block;
          width: 100%;
          aspect-ratio: 3 / 4;
          object-fit: contain;
          border-radius: 13px;
          background: #fff;
        }
        .ebook-price-panel {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 12px;
          margin-top: 28px;
        }
        .ebook-current-price {
          color: #fff;
          font-size: 30px;
          font-weight: 900;
        }
        .ebook-old-price {
          color: #cbd5e1;
          font-size: 16px;
          text-decoration: line-through;
        }
        .ebook-free-label {
          color: #fef3c7;
          font-size: 25px;
          font-weight: 900;
        }
        .ebook-cta {
          display: inline-flex;
          min-height: 54px;
          align-items: center;
          justify-content: center;
          gap: 9px;
          margin-top: 25px;
          padding: 0 27px;
          border: 0;
          border-radius: 12px;
          color: #172033;
          background: #fbbf24;
          box-shadow: 0 9px 24px rgba(0,0,0,.15);
          font-size: 15px;
          font-weight: 900;
          text-decoration: none;
          transition: transform .2s, background .2s;
        }
        .ebook-cta:hover {
          transform: translateY(-2px);
          background: #f59e0b;
        }
        .ebook-trust {
          margin-top: 15px;
          color: #dbeafe;
          font-size: 12px;
        }
        .ebook-section { padding: 65px 0; }
        .ebook-section-white { background: #fff; }
        .ebook-section-heading {
          max-width: 720px;
          margin: 0 auto 30px;
          text-align: center;
        }
        .ebook-section-heading h2 {
          margin: 0 0 12px;
          color: #172033;
          font-size: clamp(25px, 4vw, 34px);
          font-weight: 900;
          letter-spacing: -.8px;
        }
        .ebook-section-heading p {
          margin: 0;
          color: #64748b;
          font-size: 15px;
          line-height: 1.8;
        }
        .ebook-description-card {
          max-width: 900px;
          margin: 0 auto;
          padding: clamp(24px, 4vw, 42px);
          border: 1px solid #e2e8f0;
          border-radius: 20px;
          background: #fff;
          box-shadow: 0 12px 35px rgba(15, 23, 42, .045);
        }
        .ebook-description-content {
          color: #334155;
          font-size: 16px;
          line-height: 1.9;
          letter-spacing: .005em;
          overflow-wrap: anywhere;
        }
        .ebook-description-content > :first-child { margin-top: 0; }
        .ebook-description-content > :last-child { margin-bottom: 0; }
        .ebook-description-content p {
          margin: 0 0 1.25em;
          color: #475569;
        }
        .ebook-description-content strong,
        .ebook-description-content b {
          color: #172033;
          font-weight: 800;
        }
        .ebook-description-content hr {
          height: 1px;
          margin: 1.8em 0;
          border: 0;
          background: #e2e8f0;
        }
        .ebook-description-content h2,
        .ebook-description-content h3,
        .ebook-description-content h4 {
          margin: 1.8em 0 .7em;
          color: #172033;
          font-weight: 800;
          line-height: 1.35;
        }
        .ebook-description-content h2 { font-size: 1.45rem; }
        .ebook-description-content h3 { font-size: 1.2rem; }
        .ebook-description-content h4 { font-size: 1.05rem; }
        .ebook-description-content ul,
        .ebook-description-content ol {
          margin: .8em 0 1.25em;
          padding-left: 1.6em;
        }
        .ebook-description-content ul { list-style: disc; }
        .ebook-description-content ol { list-style: decimal; }
        .ebook-description-content li {
          margin: .55em 0;
          padding-left: .35em;
          color: #475569;
        }
        .ebook-description-content li::marker { color: #2563eb; font-weight: 800; }
        .ebook-description-content blockquote {
          margin: 1.4em 0;
          padding: .9em 1.1em;
          border-left: 4px solid #2563eb;
          border-radius: 0 10px 10px 0;
          background: #eff6ff;
          color: #334155;
        }
        .ebook-description-content a {
          color: #2563eb;
          text-decoration: underline;
          overflow-wrap: anywhere;
        }
        .ebook-description-content img {
          display: block;
          max-width: 100%;
          height: auto;
          margin: 1.25em auto;
          border-radius: 12px;
        }
        .ebook-description-content table {
          display: block;
          max-width: 100%;
          overflow-x: auto;
          border-collapse: collapse;
          margin: 1.25em 0;
        }
        .ebook-description-content th,
        .ebook-description-content td {
          border: 1px solid #e2e8f0;
          padding: .65em .8em;
          text-align: left;
        }
        .ebook-description-content th {
          background: #f8fafc;
          color: #172033;
          font-weight: 800;
        }
        .ebook-bundle-card {
          max-width: 900px;
          margin: 28px auto 0;
          padding: clamp(22px, 3.5vw, 34px);
          border: 1px solid #bfdbfe;
          border-radius: 20px;
          background: linear-gradient(145deg, #eff6ff 0%, #fff 72%);
          box-shadow: 0 12px 32px rgba(37, 99, 235, .055);
        }
        .ebook-bundle-heading h3 {
          margin: 0;
          color: #172033;
          font-size: 21px;
          font-weight: 900;
          letter-spacing: -.35px;
        }
        .ebook-bundle-count {
          display: inline-flex;
          align-items: center;
          margin-bottom: 12px;
          padding: 6px 10px;
          border-radius: 999px;
          color: #1d4ed8;
          background: #dbeafe;
          font-size: 11px;
          font-weight: 900;
          letter-spacing: .04em;
          text-transform: uppercase;
        }
        .ebook-bundle-heading p {
          margin: 7px 0 18px;
          color: #64748b;
          font-size: 14px;
          line-height: 1.7;
        }
        .ebook-bundle-list {
          display: grid;
          gap: 10px;
        }
        .ebook-bundle-item {
          display: flex;
          align-items: center;
          gap: 14px;
          min-width: 0;
          padding: 13px 15px;
          border: 1px solid #e2e8f0;
          border-radius: 14px;
          background: #fff;
          color: inherit;
          text-decoration: none;
          transition: border-color .2s, transform .2s, box-shadow .2s;
        }
        .ebook-bundle-item:hover {
          transform: translateY(-1px);
          border-color: #93c5fd;
          box-shadow: 0 8px 20px rgba(37,99,235,.08);
        }
        .ebook-bundle-number {
          color: #94a3b8;
          font-size: 12px;
          font-weight: 900;
          font-variant-numeric: tabular-nums;
        }
        .ebook-bundle-cover {
          width: 54px;
          height: 70px;
          flex: 0 0 54px;
          border-radius: 8px;
          border: 1px solid #e5eaf2;
          background: #f8fafc;
          object-fit: contain;
        }
        .ebook-bundle-title {
          flex: 1;
          min-width: 0;
          color: #1e293b;
          font-size: 14px;
          font-weight: 800;
          line-height: 1.5;
          overflow-wrap: anywhere;
        }
        .ebook-bundle-link {
          flex: 0 0 auto;
          color: #2563eb;
          font-size: 12px;
          font-weight: 800;
        }
        .ebook-bundle-empty {
          margin: 0;
          color: #64748b;
          font-size: 14px;
        }
        .ebook-benefits {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 18px;
          margin-top: 30px;
        }
        .ebook-benefit {
          padding: 23px;
          border: 1px solid #e5eaf2;
          border-radius: 15px;
          background: #fff;
        }
        .ebook-benefit-icon {
          display: flex;
          width: 42px;
          height: 42px;
          align-items: center;
          justify-content: center;
          margin-bottom: 14px;
          border-radius: 12px;
          color: #2563eb;
          background: #eff6ff;
          font-size: 17px;
          font-weight: 900;
        }
        .ebook-benefit h3 {
          margin: 0 0 8px;
          color: #172033;
          font-size: 16px;
          font-weight: 800;
        }
        .ebook-benefit p {
          margin: 0;
          color: #64748b;
          font-size: 13px;
          line-height: 1.7;
        }
        .ebook-offer {
          padding: 38px;
          border: 1px solid #dbeafe;
          border-radius: 22px;
          background: linear-gradient(135deg, #eff6ff, #fff);
          text-align: center;
        }
        .ebook-offer h2 {
          margin: 0 0 12px;
          color: #172033;
          font-size: 29px;
          font-weight: 900;
        }
        .ebook-offer p {
          margin: 0;
          color: #64748b;
          line-height: 1.8;
        }
        .ebook-faq { max-width: 800px; margin: 0 auto; }
        .ebook-faq-item {
          padding: 20px 0;
          border-bottom: 1px solid #e5eaf2;
        }
        .ebook-faq-item h3 {
          margin: 0 0 8px;
          color: #172033;
          font-size: 16px;
          font-weight: 800;
        }
        .ebook-faq-item p {
          margin: 0;
          color: #64748b;
          font-size: 14px;
          line-height: 1.8;
        }
        .ebook-related-grid {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 20px;
        }
        .ebook-related-card {
          overflow: hidden;
          border: 1px solid #e5eaf2;
          border-radius: 15px;
          background: #fff;
          text-decoration: none;
          transition: transform .2s, box-shadow .2s;
        }
        .ebook-related-card:hover {
          transform: translateY(-3px);
          box-shadow: 0 12px 30px rgba(15,23,42,.08);
        }
        .ebook-related-card img {
          display: block;
          width: 100%;
          aspect-ratio: 16 / 10;
          object-fit: contain;
          background: #f1f5f9;
        }
        .ebook-related-content { padding: 16px; }
        .ebook-related-content h3 {
          margin: 0 0 8px;
          color: #172033;
          font-size: 15px;
          line-height: 1.5;
          font-weight: 800;
        }
        .ebook-related-content p {
          margin: 0;
          color: #2563eb;
          font-size: 13px;
          font-weight: 800;
        }
        .ebook-footer {
          padding: 28px 0;
          color: #94a3b8;
          background: #0f172a;
          text-align: center;
          font-size: 13px;
        }
        @media (max-width: 760px) {
          .ebook-container { width: min(100% - 30px, 560px); }
          .ebook-header-inner { min-height: 62px; }
          .ebook-hero { padding: 42px 0; }
          .ebook-hero-grid {
            grid-template-columns: 1fr;
            gap: 30px;
          }
          .ebook-hero-copy { order: 2; }
          .ebook-cover-wrap {
            order: 1;
            max-width: 230px;
          }
          .ebook-hero h1 { font-size: 34px; }
          .ebook-hero-description { font-size: 15px; }
          .ebook-section { padding: 45px 0; }
          .ebook-benefits,
          .ebook-related-grid { grid-template-columns: 1fr; }
          .ebook-description-card,
          .ebook-offer,
          .ebook-bundle-card { padding: 20px; }
          .ebook-description-content { font-size: 15px; line-height: 1.85; }
          .ebook-bundle-heading h3 { font-size: 19px; }
          .ebook-bundle-item { gap: 10px; padding: 10px; }
          .ebook-bundle-number { display: none; }
          .ebook-bundle-link { font-size: 11px; }
          .ebook-current-price { font-size: 26px; }
          .ebook-cta { width: 100%; }
        }
      `}</style>

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
        }}
      />

      <header className="ebook-header">
        <div className="ebook-container ebook-header-inner">
          <Link href="/" className="ebook-brand">
            IdeBisnisPro
          </Link>
          <Link href="/" className="ebook-header-link">
            Kembali ke Beranda
          </Link>
        </div>
      </header>

      <section className="ebook-hero">
        <div className="ebook-container ebook-hero-grid">
          <div className="ebook-hero-copy">
            <span className="ebook-category">{categoryName}</span>

            <h1>{ebook.title}</h1>

            <p className="ebook-hero-description">
              {descriptionText}
            </p>

            <div className="ebook-price-panel">
              {ebook.isFree ? (
                <span className="ebook-free-label">GRATIS</span>
              ) : (
                <>
                  <span className="ebook-current-price">
                    {formatRupiah(finalPrice)}
                  </span>
                  {hasDiscount && (
                    <span className="ebook-old-price">
                      {formatRupiah(originalPrice)}
                    </span>
                  )}
                </>
              )}
            </div>

            <Link href={purchaseUrl} className="ebook-cta">
              {ebook.isFree ? "Ambil Ebook Gratis" : "Beli Ebook Sekarang"}
              <span aria-hidden="true">→</span>
            </Link>

            <p className="ebook-trust">
              Format digital PDF • Akses melalui akun IdeBisnisPro
            </p>
          </div>

          <div className="ebook-cover-wrap">
            <Image
              src={ebook.coverUrl}
              alt={`Cover ebook ${ebook.title}`}
              width={900}
              height={1200}
              unoptimized
              className="ebook-cover"
            />
          </div>
        </div>
      </section>

      <section className="ebook-section ebook-section-white">
        <div className="ebook-container">
          <div className="ebook-section-heading">
            <h2>Tentang Ebook Ini</h2>
            <p>
              Kenali materi yang tersedia sebelum memutuskan untuk membaca
              dan mempelajarinya.
            </p>
          </div>
          <div className="ebook-description-card">
            <div
              className="ebook-description-content"
              dangerouslySetInnerHTML={{ __html: descriptionHtml }}
            />
          </div>

          {ebook.productType === "BUNDLE" && (
            <div className="ebook-bundle-card">
              <div className="ebook-bundle-heading">
                <span className="ebook-bundle-count">Isi Paket · {bundleProducts.length} Ebook</span>
                <h3>Produk yang Anda Dapatkan</h3>
                <p>
                  Paket ini mencakup {bundleProducts.length} produk ebook
                  yang dapat Anda akses setelah pembelian berhasil.
                </p>
              </div>

              {bundleProducts.length > 0 ? (
                <div className="ebook-bundle-list">
                  {bundleProducts.map((product, index) => (
                    <Link
                      key={product.id}
                      href={`/ebook/${encodeURIComponent(product.slug)}`}
                      className="ebook-bundle-item"
                    >
                      <span className="ebook-bundle-number">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <Image
                        src={product.coverUrl}
                        alt={`Cover ${product.title}`}
                        width={72}
                        height={96}
                        unoptimized
                        className="ebook-bundle-cover"
                      />
                      <span className="ebook-bundle-title">{product.title}</span>
                      <span className="ebook-bundle-link">Lihat detail →</span>
                    </Link>
                  ))}
                </div>
              ) : (
                <p className="ebook-bundle-empty">
                  Daftar produk dalam paket belum tersedia.
                </p>
              )}
            </div>
          )}
        </div>
      </section>

      <section className="ebook-section">
        <div className="ebook-container">
          <div className="ebook-section-heading">
            <h2>Akses Ebook dengan Mudah</h2>
            <p>
              Dapatkan materi digital melalui sistem perpustakaan
              IdeBisnisPro.
            </p>
          </div>

          <div className="ebook-benefits">
            <article className="ebook-benefit">
              <div className="ebook-benefit-icon">PDF</div>
              <h3>Format Digital</h3>
              <p>
                Materi tersedia dalam format PDF dan dapat dibuka melalui
                fitur perpustakaan.
              </p>
            </article>

            <article className="ebook-benefit">
              <div className="ebook-benefit-icon">✓</div>
              <h3>Akses melalui Akun</h3>
              <p>
                Ebook yang berhasil diperoleh dapat diakses melalui akun
                IdeBisnisPro sesuai ketentuan aksesnya.
              </p>
            </article>

            <article className="ebook-benefit">
              <div className="ebook-benefit-icon">↗</div>
              <h3>Bagikan Informasi</h3>
              <p>
                Bagikan halaman ebook ini kepada teman atau jaringan Anda
                melalui tautan khusus.
              </p>
            </article>
          </div>
        </div>
      </section>

      <section className="ebook-section ebook-section-white">
        <div className="ebook-container">
          <div className="ebook-offer">
            <h2>
              {ebook.isFree
                ? "Dapatkan Ebook Ini Secara Gratis"
                : "Mulai Akses Ebook Ini"}
            </h2>
            <p>
              {ebook.title} tersedia di katalog ebook IdeBisnisPro.
              Lanjutkan melalui tombol berikut untuk menggunakan proses
              akses dan transaksi yang tersedia.
            </p>
            <Link href={purchaseUrl} className="ebook-cta">
              {ebook.isFree ? "Ambil Ebook Gratis" : "Lanjutkan Pembelian"}
              <span aria-hidden="true">→</span>
            </Link>
          </div>
        </div>
      </section>

      <section className="ebook-section">
        <div className="ebook-container">
          <div className="ebook-section-heading">
            <h2>Pertanyaan Umum</h2>
            <p>Informasi dasar mengenai akses ebook di IdeBisnisPro.</p>
          </div>

          <div className="ebook-faq">
            <div className="ebook-faq-item">
              <h3>Bagaimana cara mendapatkan ebook ini?</h3>
              <p>
                Klik tombol Ambil Ebook Gratis atau Beli Ebook Sekarang.
                Anda akan diarahkan ke katalog IdeBisnisPro untuk
                melanjutkan proses yang tersedia.
              </p>
            </div>

            <div className="ebook-faq-item">
              <h3>Dalam format apa ebook tersedia?</h3>
              <p>
                Ebook ini disediakan dalam format PDF dan aksesnya
                dilakukan melalui fitur perpustakaan IdeBisnisPro.
              </p>
            </div>

            <div className="ebook-faq-item">
              <h3>Apakah saya perlu memiliki akun?</h3>
              <p>
                Ya. Akses ebook dilakukan melalui akun IdeBisnisPro.
                Jika belum memiliki akun, Anda dapat mengikuti proses
                login atau pendaftaran yang tersedia.
              </p>
            </div>

            <div className="ebook-faq-item">
              <h3>Di mana ebook yang sudah diperoleh dapat dibuka?</h3>
              <p>
                Ebook yang sudah berhasil diperoleh dapat dibuka melalui
                menu perpustakaan pada akun Anda sesuai status aksesnya.
              </p>
            </div>
          </div>
        </div>
      </section>

      {relatedEbooks.length > 0 && (
        <section className="ebook-section ebook-section-white">
          <div className="ebook-container">
            <div className="ebook-section-heading">
              <h2>Ebook Lainnya</h2>
              <p>Jelajahi ebook lain dalam kategori yang sama.</p>
            </div>

            <div className="ebook-related-grid">
              {relatedEbooks.map((item) => {
                const itemPrice = Number(item.price || 0);
                const itemDiscount =
                  item.discountPrice == null
                    ? null
                    : Number(item.discountPrice);

                const itemHasDiscount =
                  itemDiscount !== null &&
                  itemDiscount > 0 &&
                  itemDiscount < itemPrice;

                const itemFinalPrice = item.isFree
                  ? 0
                  : itemHasDiscount
                    ? itemDiscount
                    : itemPrice;

                return (
                  <Link
                    key={item.id}
                    href={`/ebook/${encodeURIComponent(item.slug)}`}
                    className="ebook-related-card"
                  >
                    <Image
                      src={item.coverUrl}
                      alt={item.title}
                      width={600}
                      height={375}
                      unoptimized
                    />
                    <div className="ebook-related-content">
                      <h3>{item.title}</h3>
                      <p>
                        {item.isFree
                          ? "Gratis"
                          : formatRupiah(itemFinalPrice)}
                      </p>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        </section>
      )}

      <footer className="ebook-footer">
        <div className="ebook-container">
          © {new Date().getFullYear()} IdeBisnisPro. Platform Edukasi &
          Ekosistem Bisnis.
        </div>
      </footer>
    </main>
  );
}