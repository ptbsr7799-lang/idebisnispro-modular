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

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const session = verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value);
    if (!session) {
      return NextResponse.json(
        { success: false, message: "Silakan login untuk mengirim komentar." },
        { status: 401 }
      );
    }

    const member = await prisma.user.findFirst({
      where: { id: session.userId, role: "USER" },
      select: { id: true },
    });
    if (!member) {
      return NextResponse.json(
        { success: false, message: "Akun anggota tidak ditemukan. Silakan login kembali." },
        { status: 401 }
      );
    }

    const { slug } = await context.params;
    const thread = await prisma.forumThread.findUnique({
      where: { slug, status: "APPROVED" },
      select: { id: true },
    });
    if (!thread) {
      return NextResponse.json(
        { success: false, message: "Diskusi tidak ditemukan." },
        { status: 404 }
      );
    }

    const input = await request.json().catch(() => null);
    const rawBody = typeof input?.body === "string" ? input.body.trim() : "";
    const parentId = typeof input?.parentId === "string" && input.parentId.trim()
      ? input.parentId.trim()
      : null;
    const body = cleanContent(rawBody);
    const plainText = body.replace(/<[^>]*>/g, " ").trim();

    if (plainText.length < 3 || plainText.length > 3000) {
      return NextResponse.json(
        { success: false, message: "Komentar harus 3–3.000 karakter." },
        { status: 400 }
      );
    }

    if (parentId) {
      const parent = await prisma.forumPost.findFirst({
        where: {
          id: parentId,
          threadId: thread.id,
          status: "APPROVED",
          parentId: null,
        },
        select: { id: true },
      });
      if (!parent) {
        return NextResponse.json(
          { success: false, message: "Komentar yang akan dibalas tidak ditemukan." },
          { status: 404 }
        );
      }
    }

    const moderation = await contentNeedsReview(plainText);
    const status = moderation.needsReview ? "PENDING" : "APPROVED";

    const post = await prisma.$transaction(async (tx) => {
      const created = await tx.forumPost.create({
        data: {
          id: crypto.randomUUID(),
          threadId: thread.id,
          authorId: member.id,
          parentId,
          body,
          status,
        },
        select: {
          id: true,
          parentId: true,
          body: true,
          createdAt: true,
          author: { select: { id: true, name: true } },
        },
      });
      if (status === "APPROVED") {
        await tx.forumThread.update({
          where: { id: thread.id },
          data: { lastActivityAt: new Date() },
        });
      }
      return created;
    });

    return NextResponse.json(
      {
        success: true,
        status,
        message: status === "PENDING"
          ? "Balasan berhasil dikirim dan sedang menunggu pemeriksaan admin."
          : parentId ? "Balasan berhasil diterbitkan." : "Komentar berhasil diterbitkan.",
        data: status === "APPROVED" ? post : undefined,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Gagal mengirim komentar Forum:", error);
    return NextResponse.json(
      { success: false, message: "Komentar belum berhasil dikirim." },
      { status: 500 }
    );
  }
}
