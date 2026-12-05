import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { prisma } from "@/modules/database/server/prisma";
import { SESSION_COOKIE, verifySessionToken } from "@/modules/authentication/server/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TOOL_KEY = "tools-bisnis-hpp-bep";
const TOOL_NAME = "Kalkulator HPP & BEP Otomatis";

type CalculatorInput = {
  materialsCost: number;
  laborCost: number;
  variableOverhead: number;
  unitsProduced: number;
  fixedMonthlyCosts: number;
  sellingPrice: number;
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

function parseInput(value: unknown): CalculatorInput | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const source = value as Record<string, unknown>;
  const keys: (keyof CalculatorInput)[] = [
    "materialsCost",
    "laborCost",
    "variableOverhead",
    "unitsProduced",
    "fixedMonthlyCosts",
    "sellingPrice",
  ];
  const parsed = {} as CalculatorInput;

  for (const key of keys) {
    const raw = source[key];
    const number = typeof raw === "number" ? raw : Number(raw);
    if (!Number.isSafeInteger(number) || number < 0 || number > 1_000_000_000_000) {
      return null;
    }
    parsed[key] = number;
  }

  if (parsed.unitsProduced < 1 || parsed.unitsProduced > 1_000_000_000) return null;
  if (parsed.sellingPrice < 1) return null;
  return parsed;
}

function calculate(input: CalculatorInput) {
  const totalVariableBatchCost =
    input.materialsCost + input.laborCost + input.variableOverhead;
  const hppPerUnit = totalVariableBatchCost / input.unitsProduced;
  const contributionPerUnit = input.sellingPrice - hppPerUnit;
  const canBreakEven = contributionPerUnit > 0;
  const breakEvenUnits = canBreakEven
    ? Math.ceil(input.fixedMonthlyCosts / contributionPerUnit)
    : null;
  const breakEvenRevenue = breakEvenUnits === null
    ? null
    : breakEvenUnits * input.sellingPrice;

  return {
    totalVariableBatchCost,
    hppPerUnit,
    sellingPrice: input.sellingPrice,
    contributionPerUnit,
    marginPercent: (contributionPerUnit / input.sellingPrice) * 100,
    fixedMonthlyCosts: input.fixedMonthlyCosts,
    breakEvenUnits,
    breakEvenRevenue,
    canBreakEven,
  };
}

export async function GET(request: NextRequest) {
  try {
    const access = await getMember(request);
    if ("error" in access) return access.error;

    const workspaces = await prisma.businessToolWorkspace.findMany({
      where: { userId: access.user.id, toolKey: TOOL_KEY },
      orderBy: { updatedAt: "desc" },
      take: 50,
      select: {
        id: true,
        title: true,
        inputData: true,
        resultData: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    return NextResponse.json({
      success: true,
      tool: { key: TOOL_KEY, name: TOOL_NAME },
      member: { name: access.user.name, email: access.user.email },
      data: workspaces,
    });
  } catch (error) {
    console.error("Gagal memuat workspace HPP & BEP:", error);
    return jsonError("Data kalkulator gagal dimuat.", 500);
  }
}

export async function POST(request: NextRequest) {
  try {
    const access = await getMember(request);
    if ("error" in access) return access.error;

    const body = await request.json().catch(() => null);
    const title = typeof body?.title === "string" ? body.title.trim().slice(0, 100) : "";
    const input = parseInput(body?.inputData);

    if (!title) return jsonError("Nama perhitungan wajib diisi.", 400);
    if (!input) return jsonError("Periksa kembali angka yang dimasukkan. Jumlah produksi minimal 1 dan harga jual harus lebih dari 0.", 400);

    const result = calculate(input);
    const id = typeof body?.id === "string" ? body.id.trim() : "";

    if (id) {
      const existing = await prisma.businessToolWorkspace.findFirst({
        where: { id, userId: access.user.id, toolKey: TOOL_KEY },
        select: { id: true },
      });
      if (!existing) return jsonError("Data perhitungan tidak ditemukan.", 404);

      const workspace = await prisma.businessToolWorkspace.update({
        where: { id },
        data: { title, inputData: input, resultData: result },
        select: { id: true, title: true, inputData: true, resultData: true, createdAt: true, updatedAt: true },
      });
      return NextResponse.json({ success: true, message: "Perhitungan berhasil diperbarui.", data: workspace });
    }

    const workspace = await prisma.businessToolWorkspace.create({
      data: {
        id: randomUUID(),
        userId: access.user.id,
        toolKey: TOOL_KEY,
        title,
        inputData: input,
        resultData: result,
      },
      select: { id: true, title: true, inputData: true, resultData: true, createdAt: true, updatedAt: true },
    });

    return NextResponse.json({ success: true, message: "Perhitungan berhasil disimpan.", data: workspace }, { status: 201 });
  } catch (error) {
    console.error("Gagal menyimpan workspace HPP & BEP:", error);
    return jsonError("Perhitungan gagal disimpan.", 500);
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
        message: `${deleted.count} perhitungan HPP & BEP berhasil dihapus. Hak akses tool tetap aktif.`,
      });
    }

    const id = typeof body?.id === "string" ? body.id.trim() : "";
    if (!id) return jsonError("ID perhitungan tidak valid.", 400);

    const deleted = await prisma.businessToolWorkspace.deleteMany({
      where: { id, userId: access.user.id, toolKey: TOOL_KEY },
    });
    if (!deleted.count) return jsonError("Data perhitungan tidak ditemukan.", 404);

    return NextResponse.json({ success: true, message: "Perhitungan berhasil dihapus." });
  } catch (error) {
    console.error("Gagal menghapus workspace HPP & BEP:", error);
    return jsonError("Data perhitungan gagal dihapus.", 500);
  }
}
