import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/modules/database/server/prisma";
import { SESSION_COOKIE, verifySessionToken } from "@/modules/authentication/server/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 100;

type RouteContext = {
  params: Promise<{
    tableName: string;
  }>;
};

function jsonSafeValue(value: unknown): unknown {
  if (typeof value === "bigint") {
    return value.toString();
  }

  if (value instanceof Date) {
    return value.toISOString();
  }

  if (Array.isArray(value)) {
    return value.map(jsonSafeValue);
  }

  if (value !== null && typeof value === "object") {
    const result: Record<string, unknown> = {};

    for (const [key, item] of Object.entries(value)) {
      result[key] = jsonSafeValue(item);
    }

    return result;
  }

  return value;
}

export async function GET(
  request: NextRequest,
  context: RouteContext
) {
  try {
    // 1. Verifikasi sesi login.
    const session = verifySessionToken(
      request.cookies.get(SESSION_COOKIE)?.value
    );

    if (!session) {
      return NextResponse.json(
        {
          success: false,
          message: "Silakan login terlebih dahulu.",
        },
        { status: 401 }
      );
    }

    // 2. Pastikan pengguna memiliki peran ADMIN.
    const admin = await prisma.user.findUnique({
      where: { id: session.userId },
      select: { id: true, role: true },
    });

    if (!admin || admin.role !== "ADMIN") {
      return NextResponse.json(
        {
          success: false,
          message: "Akses khusus admin.",
        },
        { status: 403 }
      );
    }

    // 3. Ambil dan validasi nama tabel.
    const { tableName } = await context.params;

    if (
      !tableName ||
      tableName.length > 63 ||
      tableName.includes("\0")
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Nama tabel tidak valid.",
        },
        { status: 400 }
      );
    }

    // Hanya tabel fisik dalam schema public yang diizinkan.
    const existingTables = await prisma.$queryRaw<
      Array<{ table_name: string }>
    >`
      SELECT table_name
      FROM information_schema.tables
      WHERE table_schema = 'public'
        AND table_type = 'BASE TABLE'
        AND table_name = ${tableName}
      LIMIT 1
    `;

    if (existingTables.length === 0) {
      return NextResponse.json(
        {
          success: false,
          message: "Tabel tidak ditemukan atau tidak diizinkan.",
        },
        { status: 404 }
      );
    }

    // 4. Ambil informasi kolom.
    const columns = await prisma.$queryRaw<
      Array<{
        name: string;
        type: string;
        nullable: string;
        defaultValue: string | null;
        position: number;
      }>
    >`
      SELECT
        column_name AS name,
        data_type AS type,
        is_nullable AS nullable,
        column_default AS "defaultValue",
        ordinal_position AS position
      FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name = ${tableName}
      ORDER BY ordinal_position ASC
    `;

    // 5. Batasi jumlah baris per halaman.
    const searchParams = request.nextUrl.searchParams;

    const requestedPage = Number(searchParams.get("page") ?? "1");
    const requestedPageSize = Number(
      searchParams.get("pageSize") ?? String(DEFAULT_PAGE_SIZE)
    );

    const page =
      Number.isSafeInteger(requestedPage) && requestedPage > 0
        ? Math.min(requestedPage, 1000000)
        : 1;

    const pageSize =
      Number.isSafeInteger(requestedPageSize) && requestedPageSize > 0
        ? Math.min(requestedPageSize, MAX_PAGE_SIZE)
        : DEFAULT_PAGE_SIZE;

    // Escape identifier PostgreSQL. Nama tabel sudah divalidasi
    // terhadap information_schema dan tidak berasal dari SQL bebas.
    const quotedTableName = `"${tableName.replace(/"/g, '""')}"`;
    const qualifiedTableName = `"public".${quotedTableName}`;

    // 6. Hitung total baris.
    const countResult = await prisma.$queryRawUnsafe<
      Array<{ total: string }>
    >(
      `SELECT COUNT(*)::text AS total FROM ${qualifiedTableName}`
    );

    const total = Number(countResult[0]?.total ?? "0");
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const safePage = Math.min(page, totalPages);
    const offset = (safePage - 1) * pageSize;

    // 7. Ambil hanya data untuk halaman yang diminta.
    // Nilai LIMIT dan OFFSET menggunakan parameter SQL.
    const rows = await prisma.$queryRawUnsafe<
      Array<Record<string, unknown>>
    >(
      `SELECT * FROM ${qualifiedTableName} LIMIT $1 OFFSET $2`,
      pageSize,
      offset
    );

    return NextResponse.json({
      success: true,
      table: tableName,
      schema: "public",
      columns: columns.map((column) => ({
        ...column,
        nullable: column.nullable === "YES",
      })),
      data: jsonSafeValue(rows),
      pagination: {
        page: safePage,
        pageSize,
        total,
        totalPages,
      },
    });
  } catch (error) {
    console.error("Gagal membaca detail tabel:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Gagal membaca detail tabel database.",
      },
      { status: 500 }
    );
  }
}
