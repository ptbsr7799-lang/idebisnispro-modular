
import { randomUUID } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import sanitizeHtml from "sanitize-html";
import { prisma } from "@/lib/prisma";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type RouteContext = {
  params: Promise<{ slug: string }>;
};

function sanitizeArticleContent(content: string) {
  return sanitizeHtml(content, {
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
}

export async function GET(
  request: NextRequest,
  context: RouteContext
) {
  try {
    const { slug } = await context.params;

    const article = await prisma.article.findFirst({
      where: {
        slug,
        publishedAt: { lte: new Date() },
      },
      select: {
        id: true,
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
        socialHashtags: true,
        socialCaption: true,
        sources: true,
        internalLinks: true,
        publishedAt: true,
        createdAt: true,
      },
    });

    if (!article) {
      return NextResponse.json(
        {
          success: false,
          message: "Artikel tidak ditemukan.",
        },
        { status: 404 }
      );
    }

    const visitorCookieName = "idebisnispro_article_visitor";
    const existingVisitorKey =
      request.cookies.get(visitorCookieName)?.value;

    const isValidVisitorKey =
      !!existingVisitorKey &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        existingVisitorKey
      );

    const visitorKey = isValidVisitorKey
      ? existingVisitorKey
      : randomUUID();

    // Satu pengunjung dihitung satu kali untuk setiap artikel.
    await prisma.articleView.createMany({
      data: [
        {
          id: randomUUID(),
          articleId: article.id,
          visitorKey,
        },
      ],
      skipDuplicates: true,
    });

    const sessionToken = request.cookies.get(SESSION_COOKIE)?.value;
    const session = verifySessionToken(sessionToken);

    const [
      viewsCount,
      likesCount,
      comments,
      likedRecord,
    ] = await Promise.all([
      prisma.articleView.count({
        where: { articleId: article.id },
      }),

      prisma.articleLike.count({
        where: { articleId: article.id },
      }),

      prisma.articleComment.findMany({
        where: {
          articleId: article.id,
          status: "APPROVED",
        },
        orderBy: { createdAt: "asc" },
        take: 100,
        select: {
          id: true,
          content: true,
          createdAt: true,
          user: {
            select: {
              name: true,
            },
          },
        },
      }),

      session
        ? prisma.articleLike.findUnique({
            where: {
              articleId_userId: {
                articleId: article.id,
                userId: session.userId,
              },
            },
            select: { id: true },
          })
        : Promise.resolve(null),
    ]);

    const safeArticle = {
      ...article,
      content: sanitizeArticleContent(article.content),

      // Nilai cadangan untuk kebutuhan metadata dan berbagi.
      seoTitle: article.seoTitle?.trim() || article.title,
      metaDescription:
        article.metaDescription?.trim() ||
        article.content
          .replace(/<[^>]*>/g, " ")
          .replace(/\s+/g, " ")
          .trim()
          .slice(0, 160),
      imageAlt: article.imageAlt?.trim() || article.title,
    };

    const response = NextResponse.json({
      success: true,
      data: {
        ...safeArticle,
        viewsCount,
        likesCount,
        isLiked: Boolean(likedRecord),
        comments: comments.map((comment) => ({
          id: comment.id,
          content: comment.content,
          createdAt: comment.createdAt,
          userName: comment.user.name,
        })),
      },
    });

    if (!isValidVisitorKey) {
      response.cookies.set(visitorCookieName, visitorKey, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 365,
      });
    }

    return response;
  } catch (error) {
    console.error("GET /api/articles/[slug] error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Gagal memuat detail artikel.",
      },
      { status: 500 }
    );
  }
}
