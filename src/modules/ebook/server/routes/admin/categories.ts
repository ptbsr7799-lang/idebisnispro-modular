import { NextRequest, NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/modules/database/server/prisma";
import { SESSION_COOKIE, verifySessionToken } from "@/modules/authentication/server/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type CategoryInput = {
  id?: string;
  name?: string;
  slug?: string;
  description?: string | null;
  parentId?: string | null;
  sortOrder?: number;
  isActive?: boolean;
};

async function getAdmin(request: NextRequest) {
  const session = verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value);
  if (!session) return { response: NextResponse.json({ success: false, message: "Silakan login terlebih dahulu." }, { status: 401 }) };
  const admin = await prisma.user.findUnique({ where: { id: session.userId }, select: { id: true, role: true } });
  if (!admin || admin.role !== "ADMIN") return { response: NextResponse.json({ success: false, message: "Akses khusus admin." }, { status: 403 }) };
  return { admin };
}

function createSlug(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 180);
}

function parseCategory(body: CategoryInput) {
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const rawSlug = typeof body.slug === "string" ? body.slug.trim() : "";
  const slug = createSlug(rawSlug || name);
  const description = body.description === undefined || body.description === null ? null : typeof body.description === "string" ? body.description.trim() : undefined;
  const sortOrder = body.sortOrder === undefined ? 0 : body.sortOrder;
  const isActive = body.isActive === undefined ? true : body.isActive;
  const parentId = body.parentId === undefined || body.parentId === null || body.parentId === "" ? null : String(body.parentId).trim();
  if (!name) return { error: "Nama kategori wajib diisi." };
  if (name.length > 150) return { error: "Nama kategori maksimal 150 karakter." };
  if (!slug || slug.length > 180) return { error: "Slug kategori tidak valid." };
  if (description === undefined) return { error: "Deskripsi kategori harus berupa teks." };
  if (description && description.length > 1000) return { error: "Deskripsi maksimal 1.000 karakter." };
  if (typeof sortOrder !== "number" || !Number.isInteger(sortOrder) || sortOrder < 0 || sortOrder > 100000) return { error: "Urutan kategori harus berupa bilangan bulat positif." };
  if (typeof isActive !== "boolean") return { error: "Status kategori tidak valid." };
  if (parentId && parentId.length > 200) return { error: "Kategori utama tidak valid." };
  return { data: { name, slug, description, parentId, sortOrder, isActive } };
}

async function validateParent(parentId: string | null, currentId?: string) {
  if (!parentId) return null;
  if (parentId === currentId) return "Kategori tidak dapat menjadi induk bagi dirinya sendiri.";
  const parent = await prisma.ebookCategoryItem.findUnique({ where: { id: parentId }, select: { id: true, parentId: true, isActive: true } });
  if (!parent) return "Kategori utama tidak ditemukan.";
  if (parent.parentId) return "Subkategori hanya boleh berada satu tingkat di bawah kategori utama.";
  return null;
}

function handlePrismaError(error: unknown) {
  const code = typeof error === "object" && error !== null && "code" in error ? String(error.code) : "";
  if (code === "P2002") return NextResponse.json({ success: false, message: "Nama dalam kategori utama atau slug kategori sudah digunakan." }, { status: 409 });
  if (code === "P2025") return NextResponse.json({ success: false, message: "Kategori tidak ditemukan." }, { status: 404 });
  console.error("Kesalahan API kategori ebook:", error);
  return NextResponse.json({ success: false, message: "Terjadi kesalahan saat memproses kategori ebook." }, { status: 500 });
}

// GET: kategori bertingkat. level=leaf dipakai formulir ebook.
export async function GET(request: NextRequest) {
  try {
    const access = await getAdmin(request);
    if ("response" in access) return access.response;
    const params = request.nextUrl.searchParams;
    const search = (params.get("search") ?? "").trim().slice(0, 150);
    const page = Math.max(1, Number(params.get("page")) || 1);
    const limit = Math.min(100, Math.max(1, Number(params.get("limit")) || 10));
    const level = params.get("level");
    const where: Prisma.EbookCategoryItemWhereInput = {
      ...(level === "leaf" ? { parentId: { not: null } } : {}),
      ...(search ? { OR: [
        { name: { contains: search, mode: "insensitive" } },
        { slug: { contains: search, mode: "insensitive" } },
        { description: { contains: search, mode: "insensitive" } },
        { parent: { is: { name: { contains: search, mode: "insensitive" } } } },
      ] } : {}),
    };
    const [total, categories, parents] = await prisma.$transaction([
      prisma.ebookCategoryItem.count({ where }),
      prisma.ebookCategoryItem.findMany({
        where, orderBy: [{ parentId: "asc" }, { sortOrder: "asc" }, { name: "asc" }],
        skip: (page - 1) * limit, take: limit,
        include: {
          parent: { select: { id: true, name: true, slug: true, isActive: true } },
          _count: { select: { ebooks: true, children: true } },
        },
      }),
      prisma.ebookCategoryItem.findMany({
        where: { parentId: null }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
        select: { id: true, name: true, slug: true, isActive: true },
      }),
    ]);
    return NextResponse.json({
      success: true,
      data: categories.map(({ _count, ...category }) => ({ ...category, ebookCount: _count.ebooks, childCount: _count.children })),
      parents,
      pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    });
  } catch (error) {
    console.error("Gagal memuat kategori ebook:", error);
    return NextResponse.json({ success: false, message: "Daftar kategori ebook gagal dimuat." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const access = await getAdmin(request);
    if ("response" in access) return access.response;
    const body = (await request.json().catch(() => null)) as CategoryInput | null;
    if (!body || typeof body !== "object") return NextResponse.json({ success: false, message: "Data kategori tidak valid." }, { status: 400 });
    const validation = parseCategory(body);
    if ("error" in validation) return NextResponse.json({ success: false, message: validation.error }, { status: 400 });
    const parentError = await validateParent(validation.data.parentId);
    if (parentError) return NextResponse.json({ success: false, message: parentError }, { status: 400 });
    if (!validation.data.parentId) {
      const duplicate = await prisma.ebookCategoryItem.findFirst({ where: { parentId: null, name: { equals: validation.data.name, mode: "insensitive" } }, select: { id: true } });
      if (duplicate) return NextResponse.json({ success: false, message: "Nama kategori utama sudah digunakan." }, { status: 409 });
    }
    const category = await prisma.ebookCategoryItem.create({ data: { id: crypto.randomUUID(), ...validation.data } });
    return NextResponse.json({ success: true, message: "Kategori ebook berhasil ditambahkan.", data: category }, { status: 201 });
  } catch (error) { return handlePrismaError(error); }
}

export async function PATCH(request: NextRequest) {
  try {
    const access = await getAdmin(request);
    if ("response" in access) return access.response;
    const body = (await request.json().catch(() => null)) as CategoryInput | null;
    const id = typeof body?.id === "string" ? body.id.trim() : "";
    if (!body || !id || id.length > 200) return NextResponse.json({ success: false, message: "ID kategori tidak valid." }, { status: 400 });

    const existing = await prisma.ebookCategoryItem.findUnique({ where: { id }, select: { id: true, parentId: true } });
    if (!existing) return NextResponse.json({ success: false, message: "Kategori tidak ditemukan." }, { status: 404 });

    if (typeof body.isActive === "boolean" && body.name === undefined && body.slug === undefined && body.description === undefined && body.sortOrder === undefined && body.parentId === undefined) {
      if (!body.isActive && !existing.parentId) {
        const childCount = await prisma.ebookCategoryItem.count({ where: { parentId: id, isActive: true } });
        if (childCount) return NextResponse.json({ success: false, message: "Nonaktifkan subkategori aktif terlebih dahulu." }, { status: 409 });
      }
      const category = await prisma.ebookCategoryItem.update({ where: { id }, data: { isActive: body.isActive } });
      return NextResponse.json({ success: true, message: body.isActive ? "Kategori berhasil diaktifkan." : "Kategori berhasil dinonaktifkan.", data: category });
    }

    const validation = parseCategory({ ...body, parentId: body.parentId === undefined ? existing.parentId : body.parentId });
    if ("error" in validation) return NextResponse.json({ success: false, message: validation.error }, { status: 400 });
    const parentError = await validateParent(validation.data.parentId, id);
    if (parentError) return NextResponse.json({ success: false, message: parentError }, { status: 400 });
    if (!existing.parentId && validation.data.parentId) {
      const childrenCount = await prisma.ebookCategoryItem.count({ where: { parentId: id } });
      if (childrenCount) return NextResponse.json({ success: false, message: "Kategori utama yang sudah memiliki subkategori tidak dapat dipindahkan menjadi subkategori." }, { status: 409 });
    }
    if (!validation.data.parentId) {
      const duplicate = await prisma.ebookCategoryItem.findFirst({ where: { id: { not: id }, parentId: null, name: { equals: validation.data.name, mode: "insensitive" } }, select: { id: true } });
      if (duplicate) return NextResponse.json({ success: false, message: "Nama kategori utama sudah digunakan." }, { status: 409 });
    }
    const category = await prisma.ebookCategoryItem.update({ where: { id }, data: validation.data });
    return NextResponse.json({ success: true, message: "Kategori ebook berhasil diperbarui.", data: category });
  } catch (error) { return handlePrismaError(error); }
}

export async function DELETE(request: NextRequest) {
  try {
    const access = await getAdmin(request);
    if ("response" in access) return access.response;
    const body = await request.json().catch(() => null);
    const id = typeof body?.id === "string" ? body.id.trim() : "";
    if (!id || id.length > 200) return NextResponse.json({ success: false, message: "ID kategori tidak valid." }, { status: 400 });
    const category = await prisma.ebookCategoryItem.findUnique({
      where: { id },
      select: { id: true, name: true, parentId: true, _count: { select: { ebooks: true, children: true } } },
    });
    if (!category) return NextResponse.json({ success: false, message: "Kategori tidak ditemukan." }, { status: 404 });
    if (category._count.ebooks || category._count.children) {
      return NextResponse.json({ success: false, message: category._count.ebooks
        ? `Kategori "${category.name}" masih digunakan oleh ${category._count.ebooks} ebook. Pindahkan ebook terlebih dahulu.`
        : `Kategori utama "${category.name}" masih memiliki subkategori. Pindahkan atau hapus subkategori terlebih dahulu.` }, { status: 409 });
    }
    await prisma.ebookCategoryItem.delete({ where: { id } });
    return NextResponse.json({ success: true, message: `Kategori "${category.name}" berhasil dihapus.` });
  } catch (error) { return handlePrismaError(error); }
}
