import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { prisma } from "@/modules/database/server/prisma";
import { SESSION_COOKIE, verifySessionToken } from "@/modules/authentication/server/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TOOL_KEY = "tools-bisnis-arus-kas";
const TOOL_NAME = "Template Pembukuan Arus Kas Harian";

type CashflowInput = {
  date: string;
  type: "INCOME" | "EXPENSE";
  category: string;
  description: string;
  amount: number;
};

function jsonError(message: string, status: number) {
  return NextResponse.json({ success: false, message }, { status });
}

async function getMember(request: NextRequest) {
  const session = verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value);
  if (!session) return { error: jsonError("Silakan login terlebih dahulu.", 401) };

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { id: true, name: true, email: true, role: true },
  });
  if (!user || user.role !== "USER") {
    return { error: jsonError("Akun anggota tidak ditemukan.", 401) };
  }

  const entitlement = await prisma.userFeatureEntitlement.findUnique({
    where: { userId_featureKey: { userId: user.id, featureKey: TOOL_KEY } },
    select: { id: true },
  });
  if (!entitlement) {
    return { error: jsonError("Anda belum memiliki hak akses untuk tool ini.", 403) };
  }

  return { user };
}

function parseInput(value: unknown): CashflowInput | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const source = value as Record<string, unknown>;
  const date = typeof source.date === "string" ? source.date : "";
  const type = source.type;
  const category = typeof source.category === "string" ? source.category.trim().slice(0, 60) : "";
  const description = typeof source.description === "string" ? source.description.trim().slice(0, 180) : "";
  const amount = typeof source.amount === "number" ? source.amount : Number(source.amount);

  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const parsedDate = new Date(date + "T00:00:00.000Z");
  if (Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== date) return null;
  if (type !== "INCOME" && type !== "EXPENSE") return null;
  if (!category || !description) return null;
  if (!Number.isSafeInteger(amount) || amount < 1 || amount > 1_000_000_000_000) return null;

  return { date, type, category, description, amount };
}

export async function GET(request: NextRequest) {
  try {
    const access = await getMember(request);
    if ("error" in access) return access.error;

    const data = await prisma.businessToolWorkspace.findMany({
      where: { userId: access.user.id, toolKey: TOOL_KEY },
      orderBy: [{ updatedAt: "desc" }],
      take: 500,
      select: { id: true, title: true, inputData: true, resultData: true, createdAt: true, updatedAt: true },
    });

    return NextResponse.json({
      success: true,
      tool: { key: TOOL_KEY, name: TOOL_NAME },
      member: { name: access.user.name, email: access.user.email },
      data,
    });
  } catch (error) {
    console.error("Gagal memuat pembukuan arus kas:", error);
    return jsonError("Data pembukuan gagal dimuat.", 500);
  }
}

export async function POST(request: NextRequest) {
  try {
    const access = await getMember(request);
    if ("error" in access) return access.error;

    const body = await request.json().catch(() => null);
    const input = parseInput(body?.inputData);
    if (!input) return jsonError("Lengkapi tanggal, jenis transaksi, kategori, keterangan, dan nominal yang valid.", 400);

    const title = input.description;
    const id = typeof body?.id === "string" ? body.id.trim() : "";

    if (id) {
      const existing = await prisma.businessToolWorkspace.findFirst({
        where: { id, userId: access.user.id, toolKey: TOOL_KEY },
        select: { id: true },
      });
      if (!existing) return jsonError("Transaksi tidak ditemukan.", 404);

      const data = await prisma.businessToolWorkspace.update({
        where: { id },
        data: { title, inputData: input, resultData: {} },
        select: { id: true, title: true, inputData: true, resultData: true, createdAt: true, updatedAt: true },
      });
      return NextResponse.json({ success: true, message: "Transaksi berhasil diperbarui.", data });
    }

    const data = await prisma.businessToolWorkspace.create({
      data: { id: randomUUID(), userId: access.user.id, toolKey: TOOL_KEY, title, inputData: input, resultData: {} },
      select: { id: true, title: true, inputData: true, resultData: true, createdAt: true, updatedAt: true },
    });
    return NextResponse.json({ success: true, message: "Transaksi berhasil disimpan.", data }, { status: 201 });
  } catch (error) {
    console.error("Gagal menyimpan transaksi arus kas:", error);
    return jsonError("Transaksi gagal disimpan.", 500);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const access = await getMember(request);
    if ("error" in access) return access.error;

    const body = await request.json().catch(() => null);
    if (body?.action === "RESET") {
      const deleted = await prisma.businessToolWorkspace.deleteMany({
        where: { userId: access.user.id, toolKey: TOOL_KEY },
      });
      return NextResponse.json({
        success: true,
        deletedCount: deleted.count,
        message: `${deleted.count} transaksi arus kas berhasil dihapus. Hak akses tool tetap aktif.`,
      });
    }

    const id = typeof body?.id === "string" ? body.id.trim() : "";
    if (!id) return jsonError("ID transaksi tidak valid.", 400);

    const deleted = await prisma.businessToolWorkspace.deleteMany({
      where: { id, userId: access.user.id, toolKey: TOOL_KEY },
    });
    if (!deleted.count) return jsonError("Transaksi tidak ditemukan.", 404);

    return NextResponse.json({ success: true, message: "Transaksi berhasil dihapus." });
  } catch (error) {
    console.error("Gagal menghapus transaksi arus kas:", error);
    return jsonError("Transaksi gagal dihapus.", 500);
  }
}
