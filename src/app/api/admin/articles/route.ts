import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const categories = [
  "PASAR_SAHAM",
  "HARGA_SEMBAKO",
  "RESEP_MASAKAN",
  "EDUKASI",
  "DUNIA_USAHA",
] as const;

type ArticleInput = {
  id?: string;
  title?: string;
  slug?: string;
  content?: string;
  category?: string;
  imageUrl?: string | null;
  imageAlt?: string | null;
  seoTitle?: string | null;
  metaDescription?: string | null;
  focusKeyword?: string | null;
  secondaryKeywords?: string | null;
  tags?: string | null;
  socialHashtags?: string | null;
  socialCaption?: string | null;
  sources?: string | null;
  internalLinks?: string | null;
  publishedAt?: string;
};

async function getAdmin(request: NextRequest) {
  const session = verifySessionToken(
    request.cookies.get(SESSION_COOKIE)?.value
  );

  if (!session) {
    return {
      response: NextResponse.json(
        { success: false, message: "Silakan login terlebih dahulu." },
        { status: 401 }
      ),
    };
  }

  const admin = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { id: true, name: true, email: true, role: true },
  });

  if (!admin || admin.role !== "ADMIN") {
    return {
      response: NextResponse.json(
        { success: false, message: "Akses khusus admin." },
        { status: 403 }
      ),
    };
  }

  return { admin };
}

function readText(
  value: unknown,
  fieldName: string,
  maxLength: number
): { value: string | null; error?: string } {
  if (value === undefined || value === null) {
    return { value: null };
  }

  if (typeof value !== "string") {
    return {
      value: null,
      error: `${fieldName} harus berupa teks.`,
    };
  }

  const cleaned = value.trim();

  if (cleaned.length > maxLength) {
    return {
      value: null,
      error: `${fieldName} maksimal ${maxLength} karakter.`,
    };
  }

  return { value: cleaned || null };
}

function validateArticle(body: ArticleInput) {
  const title = typeof body.title === "string" ? body.title.trim() : "";
  const slug = typeof body.slug === "string" ? body.slug.trim() : "";
  const content =
    typeof body.content === "string" ? body.content.trim() : "";
  const category =
    typeof body.category === "string" ? body.category : "";
  const publishedAt =
    typeof body.publishedAt === "string"
      ? body.publishedAt.trim()
      : "";

  if (!title || !slug || !content || !category) {
    return {
      error: "Judul, slug, kategori, dan konten wajib diisi.",
    };
  }

  if (title.length > 250) {
    return { error: "Judul maksimal 250 karakter." };
  }

  if (
    slug.length > 250 ||
    !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)
  ) {
    return {
      error:
        "Slug hanya boleh berisi huruf kecil, angka, dan tanda hubung.",
    };
  }

  if (!categories.includes(category as (typeof categories)[number])) {
    return { error: "Kategori artikel tidak valid." };
  }

  const imageUrlResult = readText(body.imageUrl, "URL gambar", 2048);
  const imageAltResult = readText(body.imageAlt, "Alt text gambar", 500);
  const seoTitleResult = readText(body.seoTitle, "SEO Title", 250);
  const metaDescriptionResult = readText(
    body.metaDescription,
    "Meta Description",
    500
  );
  const focusKeywordResult = readText(
    body.focusKeyword,
    "Focus Keyword",
    250
  );
  const secondaryKeywordsResult = readText(
    body.secondaryKeywords,
    "Secondary Keywords",
    2000
  );
  const tagsResult = readText(body.tags, "Tags", 2000);
  const socialHashtagsResult = readText(
    body.socialHashtags,
    "Hashtags",
    2000
  );
  const socialCaptionResult = readText(
    body.socialCaption,
    "Social Caption",
    5000
  );
  const sourcesResult = readText(body.sources, "Sumber referensi", 10000);
  const internalLinksResult = readText(
    body.internalLinks,
    "Internal Links",
    5000
  );

  const fieldResults = [
    imageUrlResult,
    imageAltResult,
    seoTitleResult,
    metaDescriptionResult,
    focusKeywordResult,
    secondaryKeywordsResult,
    tagsResult,
    socialHashtagsResult,
    socialCaptionResult,
    sourcesResult,
    internalLinksResult,
  ];

  const invalidField = fieldResults.find((result) => result.error);

  if (invalidField?.error) {
    return { error: invalidField.error };
  }

  const imageUrl = imageUrlResult.value;

  if (imageUrl) {
    try {
      const parsedUrl = new URL(imageUrl);

      if (
        parsedUrl.protocol !== "https:" &&
        parsedUrl.protocol !== "http:"
      ) {
        return {
          error: "URL gambar harus menggunakan HTTP atau HTTPS.",
        };
      }
    } catch {
      return {
        error: "URL gambar tidak valid. Periksa kembali alamat gambar.",
      };
    }
  }

  if (publishedAt && Number.isNaN(Date.parse(publishedAt))) {
    return { error: "Tanggal publikasi tidak valid." };
  }

  return {
    data: {
      title,
      slug,
      content,
      category: category as (typeof categories)[number],
      imageUrl,
      imageAlt: imageAltResult.value,
      seoTitle: seoTitleResult.value,
      metaDescription: metaDescriptionResult.value,
      focusKeyword: focusKeywordResult.value,
      secondaryKeywords: secondaryKeywordsResult.value,
      tags: tagsResult.value,
      socialHashtags: socialHashtagsResult.value,
      socialCaption: socialCaptionResult.value,
      sources: sourcesResult.value,
      internalLinks: internalLinksResult.value,
      publishedAt: publishedAt ? new Date(publishedAt) : new Date(),
    },
  };
}

function handlePrismaError(error: unknown) {
  const code =
    typeof error === "object" && error !== null && "code" in error
      ? String(error.code)
      : "";

  if (code === "P2002") {
    return NextResponse.json(
      {
        success: false,
        message: "Slug sudah digunakan artikel lain. Gunakan slug berbeda.",
      },
      { status: 409 }
    );
  }

  if (code === "P2025") {
    return NextResponse.json(
      { success: false, message: "Artikel tidak ditemukan." },
      { status: 404 }
    );
  }

  console.error("Kesalahan database artikel:", error);

  return NextResponse.json(
    { success: false, message: "Terjadi kesalahan saat menyimpan artikel." },
    { status: 500 }
  );
}

export async function GET(request: NextRequest) {
  try {
    const access = await getAdmin(request);
    if ("response" in access) return access.response;

    const params = request.nextUrl.searchParams;
    const search = (params.get("search") ?? "").trim().slice(0, 150);
    const page = Math.max(1, Number(params.get("page")) || 1);
    const limit = Math.min(
      50,
      Math.max(1, Number(params.get("limit")) || 10)
    );

    const where = search
      ? {
          OR: [
            { title: { contains: search, mode: "insensitive" as const } },
            { slug: { contains: search, mode: "insensitive" as const } },
            { content: { contains: search, mode: "insensitive" as const } },
            {
              seoTitle: {
                contains: search,
                mode: "insensitive" as const,
              },
            },
            {
              focusKeyword: {
                contains: search,
                mode: "insensitive" as const,
              },
            },
          ],
        }
      : {};

    const [total, articles] = await prisma.$transaction([
      prisma.article.count({ where }),
      prisma.article.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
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
          updatedAt: true,
        },
      }),
    ]);

    return NextResponse.json({
      success: true,
      data: articles,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (error) {
    console.error("Gagal memuat artikel admin:", error);

    return NextResponse.json(
      { success: false, message: "Gagal memuat daftar artikel." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const access = await getAdmin(request);
    if ("response" in access) return access.response;

    const body = (await request.json().catch(() => null)) as
      | ArticleInput
      | null;

    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { success: false, message: "Data artikel tidak valid." },
        { status: 400 }
      );
    }

    const validation = validateArticle(body);

    if ("error" in validation) {
      return NextResponse.json(
        { success: false, message: validation.error },
        { status: 400 }
      );
    }

    const article = await prisma.article.create({
      data: {
        id: crypto.randomUUID(),
        ...validation.data,
      },
    });

    return NextResponse.json(
      {
        success: true,
        message: "Artikel berhasil ditambahkan.",
        data: article,
      },
      { status: 201 }
    );
  } catch (error) {
    return handlePrismaError(error);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const access = await getAdmin(request);
    if ("response" in access) return access.response;

    const body = (await request.json().catch(() => null)) as
      | ArticleInput
      | null;

    const id = typeof body?.id === "string" ? body.id.trim() : "";

    if (!body || !id || id.length > 200) {
      return NextResponse.json(
        { success: false, message: "ID artikel tidak valid." },
        { status: 400 }
      );
    }

    const validation = validateArticle(body);

    if ("error" in validation) {
      return NextResponse.json(
        { success: false, message: validation.error },
        { status: 400 }
      );
    }

    const article = await prisma.article.update({
      where: { id },
      data: validation.data,
    });

    return NextResponse.json({
      success: true,
      message: "Artikel berhasil diperbarui.",
      data: article,
    });
  } catch (error) {
    return handlePrismaError(error);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const access = await getAdmin(request);
    if ("response" in access) return access.response;

    const body = await request.json().catch(() => null);
    const id = typeof body?.id === "string" ? body.id.trim() : "";

    if (!id || id.length > 200) {
      return NextResponse.json(
        { success: false, message: "ID artikel tidak valid." },
        { status: 400 }
      );
    }

    const existing = await prisma.article.findUnique({
      where: { id },
      select: { id: true, title: true },
    });

    if (!existing) {
      return NextResponse.json(
        { success: false, message: "Artikel tidak ditemukan." },
        { status: 404 }
      );
    }

    await prisma.article.delete({ where: { id } });

    return NextResponse.json({
      success: true,
      message: `Artikel "${existing.title}" berhasil dihapus.`,
    });
  } catch (error) {
    return handlePrismaError(error);
  }
}