import { NextRequest, NextResponse } from "next/server";
import sanitizeHtml from "sanitize-html";
import { prisma } from "@/modules/database/server/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const safeHtml = (value: string) =>
  sanitizeHtml(value, {
    allowedTags: ["p", "br", "strong", "b", "em", "i", "u", "ul", "ol", "li", "blockquote", "a"],
    allowedAttributes: { a: ["href", "target", "rel"] },
    allowedSchemes: ["http", "https", "mailto"],
    transformTags: {
      a: sanitizeHtml.simpleTransform("a", {
        target: "_blank",
        rel: "noopener noreferrer nofollow",
      }),
    },
  });

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const thread = await prisma.forumThread.findUnique({
      where: { slug, status: "APPROVED" },
      select: {
        id: true,
        title: true,
        slug: true,
        body: true,
        createdAt: true,
        lastActivityAt: true,
        author: { select: { id: true, name: true } },
        posts: {
          where: { status: "APPROVED" },
          orderBy: { createdAt: "asc" },
          select: {
            id: true,
            parentId: true,
            body: true,
            createdAt: true,
            author: { select: { id: true, name: true } },
          },
        },
      },
    });

    if (!thread) {
      return NextResponse.json(
        { success: false, message: "Diskusi tidak ditemukan." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      data: {
        ...thread,
        body: safeHtml(thread.body),
        posts: thread.posts.map((post) => ({ ...post, body: safeHtml(post.body) })),
      },
    });
  } catch (error) {
    console.error("Gagal memuat detail Forum:", error);
    return NextResponse.json(
      { success: false, message: "Gagal memuat detail diskusi." },
      { status: 500 }
    );
  }
}
