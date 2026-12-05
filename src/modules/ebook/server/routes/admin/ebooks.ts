
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/modules/database/server/prisma";
import { SESSION_COOKIE, verifySessionToken } from "@/modules/authentication/server/auth";
import { EbookCategory } from "@prisma/client";
import { removeReplacedEbookAssets } from "@/modules/ebook/server/storage-cleanup";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type EbookInput = {
  id?: string;
  title?: string;
  slug?: string;
  description?: string;
  categoryId?: string;
  price?: number;
  discountPrice?: number | null;
  coverUrl?: string;
  pdfUrl?: string;
  htmlUrl?: string | null;
  isFree?: boolean;
  cornerBadgeEnabled?: boolean;
  cornerBadgeText?: string | null;
  productType?: "SINGLE" | "BUNDLE";
  bundleProductIds?: string[];
  bundleFeatures?: Array<{ key: string; name: string }>;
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
    select: { id: true, role: true },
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
): { value: string; error?: string } {
  if (typeof value !== "string") {
    return {
      value: "",
      error: `${fieldName} wajib berupa teks.`,
    };
  }

  const cleaned = value.trim();

  if (!cleaned) {
    return {
      value: "",
      error: `${fieldName} wajib diisi.`,
    };
  }

  if (cleaned.length > maxLength) {
    return {
      value: "",
      error: `${fieldName} maksimal ${maxLength} karakter.`,
    };
  }

  return { value: cleaned };
}

function validateUrl(value: string, fieldName: string) {
  try {
    const url = new URL(value);

    if (url.protocol !== "https:" && url.protocol !== "http:") {
      return `${fieldName} harus menggunakan HTTP atau HTTPS.`;
    }

    return null;
  } catch {
    return `${fieldName} tidak valid. Periksa kembali URL.`;
  }
}

function validatePdfReference(value: string) {
  if (/^https?:\/\//i.test(value)) {
    return validateUrl(value, "URL PDF");
  }

  if (
    value.startsWith("/") ||
    value.includes("\\") ||
    value.includes("?") ||
    value.includes("#") ||
    value.includes("%") ||
    value.includes("..")
  ) {
    return "Nama file PDF atau path penyimpanan tidak valid.";
  }

  const segments = value.split("/");

  if (
    segments.some(
      (segment) =>
        !segment ||
        segment === "." ||
        segment.trim() !== segment
    )
  ) {
    return "Path file PDF tidak valid.";
  }

  if (!value.toLowerCase().endsWith(".pdf")) {
    return "File harus menggunakan format PDF.";
  }

  return null;
}

// HTML hanya boleh berupa nama file UUID hasil upload ke bucket privat.
function validateHtmlReference(value: string) {
  if (!value) return null;

  const uuidHtmlPattern =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.html$/i;

  if (!uuidHtmlPattern.test(value)) {
    return "Referensi file HTML tidak valid. Silakan unggah ulang file HTML.";
  }

  return null;
}

function legacyCategory(slug: string): EbookCategory {
  const mapping: Record<string, EbookCategory> = {
    umum: "UMUM",
    pemula: "LEVEL_1_PEMULA",
    autopilot: "LEVEL_2_AUTOPILOT",
    "ekspansi-usaha": "LEVEL_3_EKSPANSI",
    "bisnis-corporate": "LEVEL_4_IPO",
    "level-1-pemula": "LEVEL_1_PEMULA",
    "level-2-autopilot": "LEVEL_2_AUTOPILOT",
    "level-3-ekspansi": "LEVEL_3_EKSPANSI",
    "level-4-ipo": "LEVEL_4_IPO",
    "level-4-corporate": "LEVEL_4_IPO",
    "package-promo-1": "UMUM",
    "package-promo-2": "UMUM",
    "package-promo-3": "UMUM",
  };

  return mapping[slug] ?? "UMUM";
}

async function validateEbook(body: EbookInput) {
  const titleResult = readText(body.title, "Judul ebook", 250);
  const slugResult = readText(body.slug, "Slug", 250);
  const descriptionResult = readText(
    body.description,
    "Deskripsi",
    10000
  );
  const coverResult = readText(body.coverUrl, "URL sampul", 2048);

  const pdfValue =
    typeof body.pdfUrl === "string" ? body.pdfUrl.trim() : "";

  if (
    body.pdfUrl !== undefined &&
    typeof body.pdfUrl !== "string"
  ) {
    return { error: "Referensi PDF harus berupa teks." };
  }

  const htmlValue =
    typeof body.htmlUrl === "string" ? body.htmlUrl.trim() : "";

  if (
    body.htmlUrl !== undefined &&
    body.htmlUrl !== null &&
    typeof body.htmlUrl !== "string"
  ) {
    return { error: "Referensi HTML harus berupa teks." };
  }

  const fieldResults = [
    titleResult,
    slugResult,
    descriptionResult,
    coverResult,
  ];

  const invalidField = fieldResults.find((result) => result.error);

  if (invalidField?.error) {
    return { error: invalidField.error };
  }

  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slugResult.value)) {
    return {
      error:
        "Slug hanya boleh berisi huruf kecil, angka, dan tanda hubung.",
    };
  }

  const coverError = validateUrl(coverResult.value, "URL sampul");
  if (coverError) return { error: coverError };

  // PDF boleh kosong jika ebook menggunakan HTML.
  if (pdfValue) {
    const pdfError = validatePdfReference(pdfValue);
    if (pdfError) return { error: pdfError };
  }

  const htmlError = validateHtmlReference(htmlValue);
  if (htmlError) return { error: htmlError };

  const productType = body.productType === "BUNDLE" ? "BUNDLE" : "SINGLE";
  if (body.productType !== undefined && body.productType !== "SINGLE" && body.productType !== "BUNDLE") {
    return { error: "Jenis produk tidak valid." };
  }
  if (productType === "SINGLE" && !pdfValue && !htmlValue) {
    return { error: "Silakan isi referensi PDF atau unggah file HTML ebook." };
  }
  if (productType === "BUNDLE" && (pdfValue || htmlValue)) {
    return { error: "Produk Paket Bundling tidak menggunakan file PDF atau HTML sendiri." };
  }
  const bundleProductIds = Array.isArray(body.bundleProductIds)
    ? [...new Set(body.bundleProductIds.filter((id): id is string => typeof id === "string").map(id => id.trim()).filter(Boolean))]
    : [];
  if (productType === "BUNDLE" && bundleProductIds.length === 0) {
    return { error: "Pilih minimal satu produk yang termasuk dalam paket." };
  }
  if (productType === "SINGLE" && bundleProductIds.length > 0) {
    return { error: "Produk tunggal tidak boleh memiliki daftar isi paket." };
  }
  if (bundleProductIds.includes(body.id || "")) {
    return { error: "Paket tidak dapat memasukkan dirinya sendiri." };
  }
  if (bundleProductIds.length > 0) {
    const included = await prisma.ebook.findMany({
      where: { id: { in: bundleProductIds }, productType: "SINGLE" },
      select: { id: true },
    });
    if (included.length !== bundleProductIds.length) {
      return { error: "Sebagian produk paket tidak ditemukan atau bukan produk tunggal." };
    }
  }
  const bundleFeatures = Array.isArray(body.bundleFeatures)
    ? body.bundleFeatures.map((item) => ({
        key: typeof item?.key === "string" ? item.key.trim().toLowerCase() : "",
        name: typeof item?.name === "string" ? item.name.trim() : "",
      })).filter(item => item.key && item.name && /^[a-z0-9_-]{2,80}$/.test(item.key) && item.name.length <= 120)
    : [];
  if (productType === "SINGLE" && bundleFeatures.length > 0) {
    return { error: "Produk tunggal tidak boleh memiliki fitur paket." };
  }
  if (Array.isArray(body.bundleFeatures) && bundleFeatures.length !== body.bundleFeatures.length) {
    return { error: "Daftar fitur paket tidak valid. Periksa nama dan kode fitur." };
  }

  if (
    typeof body.categoryId !== "string" ||
    !body.categoryId.trim() ||
    body.categoryId.length > 200
  ) {
    return { error: "Kategori ebook wajib dipilih." };
  }

  if (
    typeof body.price !== "number" ||
    !Number.isSafeInteger(body.price) ||
    body.price < 0 ||
    body.price > 2_000_000_000
  ) {
    return {
      error: "Harga harus berupa bilangan bulat nonnegatif yang valid.",
    };
  }

  const discountPrice = body.discountPrice ?? null;

  if (
    discountPrice !== null &&
    (typeof discountPrice !== "number" ||
      !Number.isSafeInteger(discountPrice) ||
      discountPrice < 0 ||
      discountPrice > 2_000_000_000)
  ) {
    return { error: "Harga diskon tidak valid." };
  }

  if (discountPrice !== null && discountPrice >= body.price) {
    return {
      error: "Harga diskon harus lebih rendah daripada harga normal.",
    };
  }

  if (typeof body.isFree !== "boolean") {
    return { error: "Status ebook gratis tidak valid." };
  }

  const cornerBadgeEnabled = body.cornerBadgeEnabled === true;
  const cornerBadgeText = typeof body.cornerBadgeText === "string" ? body.cornerBadgeText.trim() : "";
  if (cornerBadgeText.length > 40) return { error: "Teks Corner Badge maksimal 40 karakter." };
  if (cornerBadgeEnabled && !cornerBadgeText) return { error: "Nama penanda status wajib diisi jika Corner Badge ditampilkan." };

  const category = await prisma.ebookCategoryItem.findUnique({
    where: { id: body.categoryId.trim() },
    select: {
      id: true,
      slug: true,
      isActive: true,
      parentId: true,
      parent: { select: { id: true, name: true, isActive: true } },
    },
  });

  if (!category) {
    return { error: "Kategori ebook tidak ditemukan." };
  }

  if (!category.parentId || !category.parent) {
    return { error: "Ebook harus ditempatkan pada subkategori di bawah kategori utama." };
  }

  if (!category.isActive || !category.parent.isActive) {
    return {
      error: "Kategori atau kategori utamanya nonaktif dan tidak dapat dipilih untuk ebook.",
    };
  }

  return {
    data: {
      title: titleResult.value,
      slug: slugResult.value,
      description: descriptionResult.value,
      categoryId: category.id,
      category: legacyCategory(category.slug),
      price: body.isFree ? 0 : body.price,
      discountPrice: body.isFree ? null : discountPrice,
      coverUrl: coverResult.value,
      pdfUrl: pdfValue,
      htmlUrl: htmlValue || null,
      isFree: body.isFree,
      productType,
      bundleProductIds: productType === "BUNDLE" ? bundleProductIds : [],
      bundleFeatures: productType === "BUNDLE" ? bundleFeatures : [],
      cornerBadgeEnabled,
      cornerBadgeText: cornerBadgeEnabled ? cornerBadgeText : null,
    },
  };
}

function handlePrismaError(error: unknown) {
  const code =
    typeof error === "object" &&
    error !== null &&
    "code" in error
      ? String(error.code)
      : "";

  if (code === "P2002") {
    return NextResponse.json(
      {
        success: false,
        message: "Slug ebook sudah digunakan. Gunakan slug lain.",
      },
      { status: 409 }
    );
  }

  if (code === "P2025") {
    return NextResponse.json(
      { success: false, message: "Ebook tidak ditemukan." },
      { status: 404 }
    );
  }

  if (code === "P2003" || code === "P2014") {
    return NextResponse.json(
      {
        success: false,
        message:
          "Operasi ditolak karena ebook atau kategori masih memiliki relasi data.",
      },
      { status: 409 }
    );
  }

  console.error("Kesalahan API manajemen ebook:", error);

  return NextResponse.json(
    {
      success: false,
      message: "Terjadi kesalahan saat memproses data ebook.",
    },
    { status: 500 }
  );
}

// GET: daftar ebook, pencarian, pagination.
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
              description: {
                contains: search,
                mode: "insensitive" as const,
              },
            },
          ],
        }
      : {};

    const [total, ebooks] = await prisma.$transaction([
      prisma.ebook.count({ where }),
      prisma.ebook.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
        include: {
          categoryInfo: {
            select: {
              id: true,
              name: true,
              slug: true,
              isActive: true,
            },
          },
          _count: {
            select: {
              orderItems: true,
              savedBy: true,
            },
          },
        },
      }),
    ]);

    return NextResponse.json({
      success: true,
      data: ebooks.map((ebook) => ({
        ...ebook,
        orderItemCount: ebook._count.orderItems,
        savedCount: ebook._count.savedBy,
        _count: undefined,
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (error) {
    console.error("Gagal memuat daftar ebook admin:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Daftar ebook gagal dimuat.",
      },
      { status: 500 }
    );
  }
}

// POST: tambah ebook.
export async function POST(request: NextRequest) {
  try {
    const access = await getAdmin(request);
    if ("response" in access) return access.response;

    const body = (await request.json().catch(() => null)) as
      | EbookInput
      | null;

    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { success: false, message: "Data ebook tidak valid." },
        { status: 400 }
      );
    }

    const validation = await validateEbook(body);

    if ("error" in validation) {
      return NextResponse.json(
        { success: false, message: validation.error },
        { status: 400 }
      );
    }

    const ebook = await prisma.ebook.create({
      data: {
        id: crypto.randomUUID(),
        ...validation.data,
      },
      include: {
        categoryInfo: {
          select: { id: true, name: true, slug: true, isActive: true },
        },
      },
    });

    return NextResponse.json(
      {
        success: true,
        message: "Ebook berhasil ditambahkan.",
        data: ebook,
      },
      { status: 201 }
    );
  } catch (error) {
    return handlePrismaError(error);
  }
}

// PATCH: edit ebook dan pertahankan HTML lama jika tidak diganti.
export async function PATCH(request: NextRequest) {
  try {
    const access = await getAdmin(request);
    if ("response" in access) return access.response;

    const body = (await request.json().catch(() => null)) as
      | EbookInput
      | null;

    const id = typeof body?.id === "string" ? body.id.trim() : "";

    if (!body || !id || id.length > 200) {
      return NextResponse.json(
        { success: false, message: "ID ebook tidak valid." },
        { status: 400 }
      );
    }

    const existing = await prisma.ebook.findUnique({
      where: { id },
      select: {
        id: true,
        coverUrl: true,
        pdfUrl: true,
        htmlUrl: true,
      },
    });

    if (!existing) {
      return NextResponse.json(
        { success: false, message: "Ebook tidak ditemukan." },
        { status: 404 }
      );
    }

    const bodyWithExistingHtml: EbookInput = {
      ...body,
      htmlUrl:
        body.htmlUrl === undefined
          ? existing.htmlUrl
          : body.htmlUrl,
    };

    const validation = await validateEbook(bodyWithExistingHtml);

    if ("error" in validation) {
      return NextResponse.json(
        { success: false, message: validation.error },
        { status: 400 }
      );
    }

    const ebook = await prisma.ebook.update({
      where: { id },
      data: validation.data,
      include: {
        categoryInfo: {
          select: { id: true, name: true, slug: true, isActive: true },
        },
      },
    });

    const assetsCleaned = await removeReplacedEbookAssets(
      { coverUrl: existing.coverUrl, pdfUrl: existing.pdfUrl, htmlUrl: existing.htmlUrl },
      { coverUrl: ebook.coverUrl, pdfUrl: ebook.pdfUrl, htmlUrl: ebook.htmlUrl },
      id
    );

    return NextResponse.json({
      success: true,
      message: assetsCleaned
        ? "Ebook berhasil diperbarui. File lama yang sudah tidak digunakan dibersihkan dari Supabase."
        : "Ebook berhasil diperbarui, tetapi sebagian file lama gagal dihapus. Periksa log server.",
      data: ebook,
      storageCleanup: assetsCleaned ? "completed" : "partial",
    });
  } catch (error) {
    return handlePrismaError(error);
  }
}

// DELETE: hanya boleh jika ebook tidak memiliki relasi transaksi/koleksi.
export async function DELETE(request: NextRequest) {
  try {
    const access = await getAdmin(request);
    if ("response" in access) return access.response;

    const body = await request.json().catch(() => null);
    const id = typeof body?.id === "string" ? body.id.trim() : "";

    if (!id || id.length > 200) {
      return NextResponse.json(
        { success: false, message: "ID ebook tidak valid." },
        { status: 400 }
      );
    }

    const ebook = await prisma.ebook.findUnique({
      where: { id },
      select: {
        id: true,
        title: true,
        coverUrl: true,
        pdfUrl: true,
        htmlUrl: true,
        _count: {
          select: {
            orderItems: true,
            savedBy: true,
          },
        },
      },
    });

    if (!ebook) {
      return NextResponse.json(
        { success: false, message: "Ebook tidak ditemukan." },
        { status: 404 }
      );
    }

    if (
      ebook._count.orderItems > 0 ||
      ebook._count.savedBy > 0
    ) {
      return NextResponse.json(
        {
          success: false,
          message:
            `Ebook "${ebook.title}" tidak dapat dihapus karena terhubung dengan ` +
            `${ebook._count.orderItems} item pesanan dan ` +
            `${ebook._count.savedBy} koleksi anggota. Edit ebook atau gunakan kategori/status yang sesuai.`,
        },
        { status: 409 }
      );
    }

    await prisma.ebook.delete({ where: { id } });

    const assetsCleaned = await removeReplacedEbookAssets(
      { coverUrl: ebook.coverUrl, pdfUrl: ebook.pdfUrl, htmlUrl: ebook.htmlUrl },
      {}
    );

    return NextResponse.json({
      success: true,
      message: assetsCleaned
        ? "Ebook " + ebook.title + " berhasil dihapus beserta file penyimpanannya."
        : "Ebook " + ebook.title + " berhasil dihapus, tetapi sebagian file penyimpanan gagal dibersihkan. Periksa log server.",
      storageCleanup: assetsCleaned ? "completed" : "partial",
    });
  } catch (error) {
    return handlePrismaError(error);
  }
}
