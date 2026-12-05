
import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import sanitizeHtml from "sanitize-html";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{ slug: string }>;
};

async function getArticle(slug: string) {
  const article = await prisma.article.findFirst({
    where: {
      slug,
      publishedAt: { lte: new Date() },
    },
    select: {
      title: true,
      slug: true,
      content: true,
      category: true,
      imageUrl: true,
      imageAlt: true,
      seoTitle: true,
      metaDescription: true,
      focusKeyword: true,
      secondaryKeywords: true,
      tags: true,
      publishedAt: true,
    },
  });

  return article;
}

function getDescription(article: {
  title: string;
  content: string;
  metaDescription: string | null;
}) {
  const savedDescription = article.metaDescription?.trim();

  if (savedDescription) {
    return savedDescription.slice(0, 300);
  }

  const plainText = sanitizeHtml(article.content, {
    allowedTags: [],
    allowedAttributes: {},
  })
    .replace(/\s+/g, " ")
    .trim();

  return (plainText || article.title).slice(0, 160);
}

function getSiteUrl() {
  // SEO URL dinonaktifkan sementara selama pengembangan lokal.
  if (process.env.NEXT_PUBLIC_SEO_URL_ENABLED !== "true") {
    return undefined;
  }

  const value = process.env.NEXT_PUBLIC_SITE_URL?.trim();

  if (!value) return undefined;

  try {
    const url = new URL(value);

    if (url.protocol !== "https:" && url.protocol !== "http:") {
      return undefined;
    }

    return url.origin;
  } catch {
    return undefined;
  }
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const article = await getArticle(slug);

  if (!article) {
    return {
      title: "Artikel Tidak Ditemukan | IdeBisnisPro",
      robots: {
        index: false,
        follow: false,
      },
    };
  }

  const siteUrl = getSiteUrl();
  const title = article.seoTitle?.trim() || article.title;
  const description = getDescription(article);
  const canonicalPath = `/artikel/${encodeURIComponent(article.slug)}`;
  const imageUrl = article.imageUrl?.trim() || undefined;

  const absoluteImageUrl = (() => {
    if (!imageUrl) return undefined;

    try {
      const parsed = new URL(imageUrl);

      if (
        parsed.protocol === "https:" ||
        parsed.protocol === "http:"
      ) {
        return parsed.toString();
      }
    } catch {
      if (siteUrl && imageUrl.startsWith("/")) {
        return `${siteUrl}${imageUrl}`;
      }
    }

    return undefined;
  })();

  return {
    title,
    description,
    keywords: [
      article.focusKeyword,
      article.secondaryKeywords,
      article.tags,
    ]
      .filter(Boolean)
      .join(", "),
    alternates: {
      canonical: siteUrl
        ? `${siteUrl}${canonicalPath}`
        : undefined,
    },
    openGraph: {
      type: "article",
      locale: "id_ID",
      siteName: "IdeBisnisPro",
      title,
      description,
      url: siteUrl ? `${siteUrl}${canonicalPath}` : undefined,
      publishedTime: article.publishedAt.toISOString(),
      images: absoluteImageUrl
        ? [
            {
              url: absoluteImageUrl,
              alt: article.imageAlt?.trim() || article.title,
            },
          ]
        : undefined,
    },
    twitter: {
      card: absoluteImageUrl ? "summary_large_image" : "summary",
      title,
      description,
      images: absoluteImageUrl ? [absoluteImageUrl] : undefined,
    },
  };
}

export default async function ArticleDetailPage({
  params,
}: PageProps) {
  const { slug } = await params;
  const article = await getArticle(slug);

  if (!article) {
    notFound();
  }

  const content = sanitizeHtml(article.content, {
    allowedTags: [
      "p",
      "br",
      "strong",
      "b",
      "em",
      "i",
      "u",
      "s",
      "strike",
      "del",
      "h1",
      "h2",
      "h3",
      "h4",
      "ul",
      "ol",
      "li",
      "blockquote",
      "a",
      "img",
      "hr",
      "pre",
      "code",
      "table",
      "thead",
      "tbody",
      "tfoot",
      "tr",
      "th",
      "td",
    ],
    allowedAttributes: {
      a: ["href", "target", "rel"],
      img: ["src", "alt", "title", "width", "height", "class"],
      table: ["class"],
      th: ["colspan", "rowspan", "colwidth"],
      td: ["colspan", "rowspan", "colwidth"],
    },
    allowedSchemes: ["http", "https", "mailto"],
    allowedSchemesByTag: {
      img: ["http", "https"],
    },
    transformTags: {
      a: sanitizeHtml.simpleTransform(
        "a",
        {
          target: "_blank",
          rel: "noopener noreferrer nofollow",
        },
        true
      ),
    },
  });

  const imageAlt = article.imageAlt?.trim() || article.title;

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8 text-slate-800 sm:py-12">
      <article className="mx-auto max-w-4xl rounded-2xl bg-white p-5 shadow-sm sm:p-10">
        <Link
          href="/artikel"
          className="mb-6 inline-flex text-sm font-semibold text-blue-600 hover:text-blue-800"
        >
          ← Kembali ke daftar artikel
        </Link>

        <p className="mb-3 text-sm font-semibold uppercase tracking-wide text-blue-600">
          {article.category.replaceAll("_", " ")}
        </p>

        <h1 className="text-3xl font-bold leading-tight tracking-tight text-slate-900 sm:text-4xl">
          {article.title}
        </h1>

        <time
          className="mt-4 block text-sm text-slate-500"
          dateTime={article.publishedAt.toISOString()}
        >
          {new Intl.DateTimeFormat("id-ID", {
            day: "numeric",
            month: "long",
            year: "numeric",
          }).format(article.publishedAt)}
        </time>

        {article.imageUrl && (
          <Image
            src={article.imageUrl}
            alt={imageAlt}
            width={1200}
            height={630}
            unoptimized
            className="mt-7 max-h-[480px] w-full rounded-xl object-cover"
          />
        )}

        <div
          className="article-content mt-8 break-words text-base leading-8"
          dangerouslySetInnerHTML={{ __html: content }}
        />

        <div className="mt-10 border-t border-slate-200 pt-5">
          <Link
            href="/artikel"
            className="font-semibold text-blue-600 hover:text-blue-800"
          >
            Lihat artikel lainnya →
          </Link>
        </div>
      </article>

      <style>{`
        .article-content p { margin: 0 0 1.25rem; }
        .article-content h1,
        .article-content h2,
        .article-content h3,
        .article-content h4 {
          color: #0f172a;
          font-weight: 700;
          line-height: 1.4;
          margin: 2rem 0 1rem;
        }
        .article-content h1 { font-size: 1.875rem; }
        .article-content h2 { font-size: 1.5rem; }
        .article-content h3 { font-size: 1.25rem; }
        .article-content ul { list-style: disc; padding-left: 1.5rem; margin-bottom: 1.25rem; }
        .article-content ol { list-style: decimal; padding-left: 1.5rem; margin-bottom: 1.25rem; }
        .article-content li { margin-bottom: .4rem; }
        .article-content blockquote { border-left: 4px solid #2563eb; padding-left: 1rem; margin: 1.5rem 0; color: #475569; }
        .article-content a { color: #2563eb; text-decoration: underline; overflow-wrap: anywhere; }
        .article-content img { max-width: 100%; height: auto; border-radius: .75rem; margin: 1.5rem auto; }
        .article-content table { display: block; max-width: 100%; overflow-x: auto; border-collapse: collapse; margin: 1.5rem 0; }
        .article-content th, .article-content td { border: 1px solid #e2e8f0; padding: .65rem; }
        .article-content th { background: #f8fafc; font-weight: 700; }
        .article-content pre { overflow-x: auto; border-radius: .75rem; background: #f1f5f9; padding: 1rem; }
      `}</style>
    </main>
  );
}
