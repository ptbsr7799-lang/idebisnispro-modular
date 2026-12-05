import { NextRequest, NextResponse } from "next/server";
import sanitizeHtml from "sanitize-html";
import { prisma } from "@/modules/database/server/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ slug: string }> };

function sanitizeNewsContent(content: string) {
  return sanitizeHtml(content, {
    allowedTags: [
      "p", "br", "strong", "b", "em", "i", "u", "s", "del",
      "h2", "h3", "h4", "ul", "ol", "li", "blockquote",
      "a", "img", "hr", "pre", "code",
    ],
    allowedAttributes: {
      a: ["href", "target", "rel"],
      img: ["src", "alt", "title", "width", "height", "class"],
    },
    allowedSchemes: ["http", "https", "mailto"],
    allowedSchemesByTag: { img: ["http", "https"] },
    transformTags: {
      a: sanitizeHtml.simpleTransform(
        "a",
        { target: "_blank", rel: "noopener noreferrer nofollow" },
        true
      ),
    },
  });
}

export async function GET(_request: NextRequest, context: RouteContext) {
  try {
    const { slug } = await context.params;
    const news = await prisma.news.findFirst({
      where: {
        slug,
        status: "PUBLISHED",
        publishedAt: { lte: new Date() },
      },
      select: {
        id: true, title: true, slug: true, excerpt: true, content: true,
        category: true, imageUrl: true, imageAlt: true,
        publishedAt: true, createdAt: true,
      },
    });

    if (!news) {
      return NextResponse.json(
        { success: false, message: "Berita tidak ditemukan." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      data: { ...news, content: sanitizeNewsContent(news.content) },
    });
  } catch (error) {
    console.error("GET /api/news/[slug] error:", error);
    return NextResponse.json(
      { success: false, message: "Gagal memuat detail berita." },
      { status: 500 }
    );
  }
}
