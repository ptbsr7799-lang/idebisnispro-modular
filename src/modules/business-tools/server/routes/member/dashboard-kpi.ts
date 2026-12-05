import { NextRequest, NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { prisma } from "@/modules/database/server/prisma";
import { SESSION_COOKIE, verifySessionToken } from "@/modules/authentication/server/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TOOL_KEY = "tools-bisnis-dashboard-kpi";

async function getMember(request: NextRequest) {
  const session = verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value);
  if (!session) return { error: NextResponse.json({ success: false, message: "Silakan login terlebih dahulu." }, { status: 401 }) };
  const user = await prisma.user.findUnique({ where: { id: session.userId }, select: { id: true, role: true } });
  if (!user || user.role !== "USER") return { error: NextResponse.json({ success: false, message: "Akun anggota tidak ditemukan." }, { status: 401 }) };
  const entitlement = await prisma.userFeatureEntitlement.findUnique({ where: { userId_featureKey: { userId: user.id, featureKey: TOOL_KEY } }, select: { id: true } });
  if (!entitlement) return { error: NextResponse.json({ success: false, message: "Anda belum memiliki hak akses Dashboard KPI. Silakan hubungi Admin." }, { status: 403 }) };
  return { user };
}

type KpiStore = {
  employees: { id: string; name: string; role: string; department: string }[];
  indicators: { id: string; name: string; unit: string; weight: number; direction: "HIGH" | "LOW" }[];
  entries: { id: string; employeeId: string; indicatorId: string; period: string; target: number; actual: number; note: string }[];
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isString(value: unknown, max: number): value is string {
  return typeof value === "string" && value.length <= max;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function validateStore(value: unknown): value is KpiStore {
  if (!isRecord(value) || !Array.isArray(value.employees) || !Array.isArray(value.indicators) || !Array.isArray(value.entries)) return false;
  if (value.employees.length > 500 || value.indicators.length > 300 || value.entries.length > 20000) return false;
  const ids = new Set<string>();
  for (const employee of value.employees) {
    if (!isRecord(employee) || !isString(employee.id, 80) || !isString(employee.name, 100) || !employee.name.trim() || !isString(employee.role, 100) || !employee.role.trim() || !isString(employee.department, 80) || ids.has(employee.id)) return false;
    ids.add(employee.id);
  }
  ids.clear();
  for (const indicator of value.indicators) {
    if (!isRecord(indicator) || !isString(indicator.id, 80) || !isString(indicator.name, 120) || !indicator.name.trim() || !isString(indicator.unit, 30) || !isFiniteNumber(indicator.weight) || indicator.weight <= 0 || indicator.weight > 100 || (indicator.direction !== "HIGH" && indicator.direction !== "LOW") || ids.has(indicator.id)) return false;
    ids.add(indicator.id);
  }
  for (const entry of value.entries) {
    if (!isRecord(entry) || !isString(entry.id, 80) || !isString(entry.employeeId, 80) || !isString(entry.indicatorId, 80) || !isString(entry.period, 7) || !/^\d{4}-\d{2}$/.test(entry.period) || !isFiniteNumber(entry.target) || entry.target <= 0 || !isFiniteNumber(entry.actual) || entry.actual < 0 || !isString(entry.note, 500)) return false;
  }
  return true;
}

export async function GET(request: NextRequest) {
  try {
    const access = await getMember(request);
    if ("error" in access) return access.error;
    const doc = await prisma.businessToolWorkspace.findFirst({ where: { userId: access.user.id, toolKey: TOOL_KEY }, orderBy: { updatedAt: "desc" }, select: { resultData: true } });
    const result = doc?.resultData && typeof doc.resultData === "object" ? doc.resultData : { employees: [], indicators: [], entries: [] };
    return NextResponse.json({ success: true, data: result });
  } catch (error) {
    console.error("Gagal memuat Dashboard KPI:", error);
    return NextResponse.json({ success: false, message: "Data Dashboard KPI gagal dimuat." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const access = await getMember(request);
    if ("error" in access) return access.error;
    const body = await request.json().catch(() => null);
    if (!validateStore(body)) return NextResponse.json({ success: false, message: "Format data KPI tidak valid atau melebihi batas penyimpanan." }, { status: 400 });
    const existing = await prisma.businessToolWorkspace.findFirst({ where: { userId: access.user.id, toolKey: TOOL_KEY }, select: { id: true } });
    if (existing) {
      await prisma.businessToolWorkspace.update({ where: { id: existing.id }, data: { title: "Data Dashboard KPI", inputData: { version: 1 }, resultData: body as Prisma.InputJsonValue } });
    } else {
      await prisma.businessToolWorkspace.create({ data: { id: randomUUID(), userId: access.user.id, toolKey: TOOL_KEY, title: "Data Dashboard KPI", inputData: { version: 1 }, resultData: body as Prisma.InputJsonValue } });
    }
    return NextResponse.json({ success: true, message: "Data Dashboard KPI berhasil disimpan." });
  } catch (error) {
    console.error("Gagal menyimpan Dashboard KPI:", error);
    return NextResponse.json({ success: false, message: "Data Dashboard KPI gagal disimpan." }, { status: 500 });
  }
}
