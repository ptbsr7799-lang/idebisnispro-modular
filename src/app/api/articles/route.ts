
import { NextRequest, NextResponse } from "next/server";
import sanitizeHtml from "sanitize-html";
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
  imageUrl?: string;
  publishedAt?: string;
  imageAlt?: string;
  seoTitle?: string;
  metaDescription?: string;
  focusKeyword?: string;
  secondaryKeywords?: string;
  tags?: string;
  socialHashtags?: string;
  socialCaption?: string;
  sources?: string;
  internalLinks?: string;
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
    ],
    allowedAttributes: {
      a: ["href", "target", "rel"],
      img: ["src", "alt", "title", "width", "height", "class"],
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

function validateArticle(body: ArticleInput) {
  const title = typeof body.title === "string" ? body.title.trim() : "";
  const slug = typeof body.slug === "string" ? body.slug.trim() : "";

  const rawContent =
    typeof body.content === "string" ? body.content.trim() : "";

  const content = sanitizeArticleContent(rawContent);

  const category =
    typeof body.category === "string" ? body.category : "";

  const imageUrl =
    typeof body.imageUrl === "string" ? body.imageUrl.trim() : "";

  const publishedAt =
    typeof body.publishedAt === "string"
      ? body.publishedAt.trim()
      : "";

  if (!title || !slug || !content.trim() || !category) {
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

  if (imageUrl) {
    if (imageUrl.length > 2048) {
      return { error: "URL gambar maksimal 2048 karakter." };
    }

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
      imageUrl: imageUrl || null,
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
        message:
          "Slug sudah digunakan artikel lain. Gunakan slug berbeda.",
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
    {
      success: false,
      message: "Terjadi kesalahan saat menyimpan artikel.",
    },
    { status: 500 }
  );
}



export async function GET(request: NextRequest) {
  try {
    const session = verifySessionToken(
      request.cookies.get(SESSION_COOKIE)?.value
    );

    let isAdmin = false;

    if (session) {
      const user = await prisma.user.findUnique({
        where: { id: session.userId },
        select: { role: true },
      });

      isAdmin = user?.role === "ADMIN";
    }

    const params = request.nextUrl.searchParams;

    // Mendukung nama parameter lama dan baru.
    const search = (
      params.get("search") ??
      params.get("q") ??
      ""
    ).trim().slice(0, 150);

    const requestedCategory = (
      params.get("category") ?? ""
    ).trim();

    const category = categories.includes(
      requestedCategory as (typeof categories)[number]
    )
      ? (requestedCategory as (typeof categories)[number])
      : undefined;

    const requestedPage = Number(params.get("page")) || 1;
    const page = Math.max(1, Math.floor(requestedPage));

    const requestedLimit = Number(params.get("limit")) || 5;
    const limit = Math.min(
      50,
      Math.max(1, Math.floor(requestedLimit))
    );

    const where = {
      ...(search
        ? {
            OR: [
              {
                title: {
                  contains: search,
                  mode: "insensitive" as const,
                },
              },
              {
                slug: {
                  contains: search,
                  mode: "insensitive" as const,
                },
              },
              {
                content: {
                  contains: search,
                  mode: "insensitive" as const,
                },
              },
            ],
          }
        : {}),
      ...(category ? { category } : {}),
      ...(!isAdmin
        ? {
            publishedAt: {
              lte: new Date(),
            },
          }
        : {}),
    };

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
          publishedAt: true,
          createdAt: true,
          updatedAt: true,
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

          // Hitung interaksi langsung dari database.
          _count: {
            select: {
              views: true,
              likes: true,
              comments: {
                where: {
                  status: "APPROVED",
                },
              },
            },
          },
        },
      }),
    ]);

    const totalPages = Math.max(1, Math.ceil(total / limit));

    return NextResponse.json({
      success: true,

      data: articles.map((article) => ({
        id: article.id,
        title: article.title,
        slug: article.slug,
        content: sanitizeArticleContent(article.content),
        category: article.category,
        imageUrl: article.imageUrl,
        publishedAt: article.publishedAt,
        createdAt: article.createdAt,
        updatedAt: article.updatedAt,
		imageAlt: article.imageAlt || article.title,
		seoTitle: article.seoTitle || article.title,
		metaDescription: article.metaDescription,
		focusKeyword: article.focusKeyword,
		secondaryKeywords: article.secondaryKeywords,
		tags: article.tags,
		socialHashtags: article.socialHashtags,
		socialCaption: article.socialCaption,
		sources: article.sources,
		internalLinks: article.internalLinks,

        // Nama properti sesuai dengan yang dibaca HTML.
        viewsCount: article._count.views,
        likesCount: article._count.likes,
        commentsCount: article._count.comments,
      })),

      pagination: {
        page,
        limit,
        total,
        totalPages,
      },
    });
  } catch (error) {
    console.error("Gagal memuat daftar artikel:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Gagal memuat daftar artikel.",
      },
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
