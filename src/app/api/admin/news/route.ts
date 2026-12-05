import { randomUUID } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import sanitizeHtml from "sanitize-html";
import { prisma } from "@/lib/prisma";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const categories = [
  "PASAR_SAHAM", "HARGA_SEMBAKO", "RESEP_MASAKAN", "EDUKASI", "DUNIA_USAHA",
] as const;
type NewsCategory = (typeof categories)[number];
type NewsStatus = "DRAFT" | "PUBLISHED";
type NewsInput = {
  id?: string; title?: string; slug?: string; excerpt?: string;
  content?: string; category?: string; imageUrl?: string | null;
  imageAlt?: string | null; status?: string; publishedAt?: string | null;
};

async function getAdmin(request: NextRequest) {
  const session = verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value);
  if (!session) {
    return { response: NextResponse.json(
      { success: false, message: "Silakan login terlebih dahulu." }, { status: 401 }
    ) };
  }

  const admin = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { id: true, role: true },
  });

  if (!admin || admin.role !== "ADMIN") {
    return { response: NextResponse.json(
      { success: false, message: "Akses khusus admin." }, { status: 403 }
    ) };
  }
  return { admin };
}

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
        "a", { target: "_blank", rel: "noopener noreferrer nofollow" }, true
      ),
    },
  });
}

function optionalText(
  value: unknown,
  label: string,
  max: number
): { value: string | null; error?: string } {
  if (value === undefined || value === null) return { value: null };
  if (typeof value !== "string") return { value: null, error: label + " harus berupa teks." };
  const cleaned = value.trim();
  if (cleaned.length > max) return { value: null, error: label + " maksimal " + max + " karakter." };
  return { value: cleaned || null };
}

function validate(body: NewsInput) {
  const title = typeof body.title === "string" ? body.title.trim() : "";
  const slug = typeof body.slug === "string" ? body.slug.trim() : "";
  const excerpt = typeof body.excerpt === "string" ? body.excerpt.trim() : "";
  const rawContent = typeof body.content === "string" ? body.content.trim() : "";
  const category = typeof body.category === "string" ? body.category : "";
  const status = body.status === "PUBLISHED" ? "PUBLISHED" : body.status === "DRAFT" ? "DRAFT" : "";
  const imageUrlResult = optionalText(body.imageUrl, "URL gambar", 2048);
  const imageAltResult = optionalText(body.imageAlt, "Alt text gambar", 500);

  if (!title || !slug || !excerpt || !rawContent || !category || !status) {
    return { error: "Judul, slug, ringkasan, konten, kategori, dan status wajib diisi." };
  }
  if (title.length > 250) return { error: "Judul maksimal 250 karakter." };
  if (excerpt.length > 500) return { error: "Ringkasan maksimal 500 karakter." };
  if (slug.length > 250 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    return { error: "Slug hanya boleh berisi huruf kecil, angka, dan tanda hubung." };
  }
  if (!categories.includes(category as NewsCategory)) return { error: "Kategori berita tidak valid." };
  if (imageUrlResult.error) return { error: imageUrlResult.error };
  if (imageAltResult.error) return { error: imageAltResult.error };
  const imageUrl = imageUrlResult.value;
  if (imageUrl) {
    try {
      const parsed = new URL(imageUrl);
      if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
        return { error: "URL gambar harus menggunakan HTTP atau HTTPS." };
      }
    } catch {
      return { error: "URL gambar tidak valid." };
    }
  }

  let publishedAt: Date | null = null;
  if (status === "PUBLISHED") {
    if (body.publishedAt) {
      if (typeof body.publishedAt !== "string" || Number.isNaN(Date.parse(body.publishedAt))) {
        return { error: "Tanggal publikasi tidak valid." };
      }
      publishedAt = new Date(body.publishedAt);
    } else {
      publishedAt = new Date();
    }
  }

  return {
    data: {
      title, slug, excerpt, content: sanitizeNewsContent(rawContent),
      category: category as NewsCategory, imageUrl,
      imageAlt: imageAltResult.value, status: status as NewsStatus, publishedAt,
    },
  };
}

function prismaError(error: unknown) {
  const code = typeof error === "object" && error !== null && "code" in error
    ? String(error.code) : "";
  if (code === "P2002") {
    return NextResponse.json(
      { success: false, message: "Slug berita sudah digunakan. Gunakan slug berbeda." },
      { status: 409 }
    );
  }
  if (code === "P2025") {
    return NextResponse.json(
      { success: false, message: "Berita tidak ditemukan." }, { status: 404 }
    );
  }
  console.error("Kesalahan database berita:", error);
  return NextResponse.json(
    { success: false, message: "Terjadi kesalahan saat mengelola berita." },
    { status: 500 }
  );
}

export async function GET(request: NextRequest) {
  try {
    const access = await getAdmin(request);
    if ("response" in access) return access.response;
    const params = request.nextUrl.searchParams;
    const search = (params.get("search") ?? "").trim().slice(0, 150);
    const statusParam = params.get("status") ?? "";
    const status: NewsStatus | undefined =
      statusParam === "DRAFT" || statusParam === "PUBLISHED" ? statusParam : undefined;
    const page = Math.max(1, Number(params.get("page")) || 1);
    const limit = Math.min(50, Math.max(1, Number(params.get("limit")) || 10));
    const where: Prisma.NewsWhereInput = {
      ...(status ? { status } : {}),
      ...(search ? { OR: [
        { title: { contains: search, mode: "insensitive" } },
        { slug: { contains: search, mode: "insensitive" } },
        { excerpt: { contains: search, mode: "insensitive" } },
      ] } : {}),
    };
    const [total, records, draftCount, publishedCount] = await prisma.$transaction([
      prisma.news.count({ where }),
      prisma.news.findMany({
        where, orderBy: [{ updatedAt: "desc" }],
        skip: (page - 1) * limit, take: limit,
      }),
      prisma.news.count({ where: { status: "DRAFT" } }),
      prisma.news.count({ where: { status: "PUBLISHED" } }),
    ]);
    return NextResponse.json({
      success: true, data: records,
      stats: { total: draftCount + publishedCount, drafts: draftCount, published: publishedCount },
      pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    });
  } catch (error) {
    console.error("Gagal memuat daftar berita admin:", error);
    return NextResponse.json(
      { success: false, message: "Gagal memuat daftar berita." }, { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const access = await getAdmin(request);
    if ("response" in access) return access.response;
    const body = await request.json().catch(() => null) as NewsInput | null;
    if (!body || typeof body !== "object") {
      return NextResponse.json({ success: false, message: "Data berita tidak valid." }, { status: 400 });
    }
    const validation = validate(body);
    if ("error" in validation) {
      return NextResponse.json({ success: false, message: validation.error }, { status: 400 });
    }
    const news = await prisma.news.create({
      data: { id: randomUUID(), ...validation.data },
    });
    return NextResponse.json(
      { success: true, message: "Berita berhasil ditambahkan.", data: news }, { status: 201 }
    );
  } catch (error) { return prismaError(error); }
}

export async function PATCH(request: NextRequest) {
  try {
    const access = await getAdmin(request);
    if ("response" in access) return access.response;
    const body = await request.json().catch(() => null) as NewsInput | null;
    const id = typeof body?.id === "string" ? body.id.trim() : "";
    if (!body || !id || id.length > 200) {
      return NextResponse.json({ success: false, message: "ID berita tidak valid." }, { status: 400 });
    }
    const validation = validate(body);
    if ("error" in validation) {
      return NextResponse.json({ success: false, message: validation.error }, { status: 400 });
    }
    const news = await prisma.news.update({
      where: { id }, data: validation.data,
    });
    return NextResponse.json({ success: true, message: "Berita berhasil diperbarui.", data: news });
  } catch (error) { return prismaError(error); }
}

export async function DELETE(request: NextRequest) {
  try {
    const access = await getAdmin(request);
    if ("response" in access) return access.response;
    const body = await request.json().catch(() => null);
    const id = typeof body?.id === "string" ? body.id.trim() : "";
    if (!id || id.length > 200) {
      return NextResponse.json({ success: false, message: "ID berita tidak valid." }, { status: 400 });
    }
    const existing = await prisma.news.findUnique({ where: { id }, select: { id: true, title: true } });
    if (!existing) {
      return NextResponse.json({ success: false, message: "Berita tidak ditemukan." }, { status: 404 });
    }
    await prisma.news.delete({ where: { id } });
    return NextResponse.json({ success: true, message: 'Berita "' + existing.title + '" berhasil dihapus.' });
  } catch (error) { return prismaError(error); }
}
