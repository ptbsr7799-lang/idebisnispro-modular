import { NextRequest, NextResponse } from "next/server";
import sanitizeHtml from "sanitize-html";
import { prisma } from "@/modules/database/server/prisma";
import { SESSION_COOKIE, verifySessionToken } from "@/modules/authentication/server/auth";
import { contentNeedsReview } from "@/modules/admin-console/server/content-filter";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const cleanContent = (value: string) =>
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

async function getMember(request: NextRequest) {
  const session = verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value);
  if (!session) return null;

  return prisma.user.findFirst({
    where: { id: session.userId, role: "USER" },
    select: { id: true, name: true },
  });
}

function excerptFromHtml(value: string) {
  return value.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim().slice(0, 220);
}

export async function GET(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams;
    const search = (params.get("search") || "").trim().slice(0, 120);
    const sort = params.get("sort") === "popular" ? "popular" : "latest";
    const page = Math.max(1, Math.floor(Number(params.get("page")) || 1));
    const limit = Math.min(30, Math.max(1, Math.floor(Number(params.get("limit")) || 10)));
    const where = search
      ? { status: "APPROVED" as const,
          OR: [
            { title: { contains: search, mode: "insensitive" as const } },
            { body: { contains: search, mode: "insensitive" as const } },
          ],
        }
      : { status: "APPROVED" as const };

    const [total, threads] = await prisma.$transaction([
      prisma.forumThread.count({ where }),
      prisma.forumThread.findMany({
        where,
        orderBy: sort === "popular"
          ? [{ posts: { _count: "desc" } }, { lastActivityAt: "desc" }]
          : [{ lastActivityAt: "desc" }],
        skip: (page - 1) * limit,
        take: limit,
        select: {
          id: true,
          title: true,
          slug: true,
          body: true,
          createdAt: true,
          lastActivityAt: true,
          author: { select: { id: true, name: true } },
          _count: { select: { posts: { where: { status: "APPROVED" } } } },
        },
      }),
    ]);

    return NextResponse.json({
      success: true,
      data: threads.map((thread) => ({
        id: thread.id,
        title: thread.title,
        slug: thread.slug,
        excerpt: excerptFromHtml(thread.body),
        author: thread.author,
        replies: thread._count.posts,
        createdAt: thread.createdAt,
        lastActivityAt: thread.lastActivityAt,
      })),
      pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    });
  } catch (error) {
    console.error("Gagal memuat Forum:", error);
    return NextResponse.json(
      { success: false, message: "Gagal memuat diskusi Forum." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const member = await getMember(request);
    if (!member) {
      return NextResponse.json(
        { success: false, message: "Silakan login sebagai anggota untuk membuat diskusi." },
        { status: 401 }
      );
    }

    const input = await request.json().catch(() => null);
    const title = typeof input?.title === "string" ? input.title.trim() : "";
    const rawBody = typeof input?.body === "string" ? input.body.trim() : "";
    const body = cleanContent(rawBody);

    if (title.length < 8 || title.length > 180) {
      return NextResponse.json(
        { success: false, message: "Judul diskusi harus 8–180 karakter." },
        { status: 400 }
      );
    }
    if (body.replace(/<[^>]*>/g, " ").trim().length < 20 || body.length > 20000) {
      return NextResponse.json(
        { success: false, message: "Isi diskusi minimal 20 dan maksimal 20.000 karakter." },
        { status: 400 }
      );
    }

    const moderation = await contentNeedsReview(`${title}\n${body.replace(/<[^>]*>/g, " ")}`);
    const status = moderation.needsReview ? "PENDING" : "APPROVED";

    const baseSlug = title
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 90) || "diskusi";
    const slug = `${baseSlug}-${crypto.randomUUID().slice(0, 8)}`;

    const thread = await prisma.forumThread.create({
      data: {
        id: crypto.randomUUID(),
        title,
        slug,
        body,
        authorId: member.id,
        status,
      },
      select: { id: true, title: true, slug: true, createdAt: true },
    });

    return NextResponse.json(
      { success: true, status, message: status === "PENDING" ? "Diskusi berhasil dikirim dan menunggu pemeriksaan admin." : "Diskusi berhasil diterbitkan.", data: thread },
      { status: 201 }
    );
  } catch (error) {
    console.error("Gagal membuat diskusi Forum:", error);
    return NextResponse.json(
      { success: false, message: "Diskusi belum berhasil disimpan." },
      { status: 500 }
    );
  }
}
