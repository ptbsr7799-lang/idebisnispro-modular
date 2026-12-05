import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { prisma } from "@/modules/database/server/prisma";
import { SESSION_COOKIE, verifySessionToken } from "@/modules/authentication/server/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TOOL_KEY = "tools-bisnis-template-sop";
const TOOL_NAME = "Paket 20+ Template SOP Siap Edit";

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
  if (!user || user.role !== "USER") return { error: jsonError("Akun anggota tidak ditemukan.", 401) };
  const entitlement = await prisma.userFeatureEntitlement.findUnique({
    where: { userId_featureKey: { userId: user.id, featureKey: TOOL_KEY } },
    select: { id: true },
  });
  if (!entitlement) return { error: jsonError("Anda belum memiliki hak akses Paket Template SOP. Silakan hubungi Admin.", 403) };
  return { user };
}

export async function GET(request: NextRequest) {
  try {
    const access = await getMember(request);
    if ("error" in access) return access.error;
    const data = await prisma.businessToolWorkspace.findMany({
      where: { userId: access.user.id, toolKey: TOOL_KEY },
      orderBy: { updatedAt: "desc" },
      take: 100,
      select: { id: true, title: true, inputData: true, resultData: true, createdAt: true, updatedAt: true },
    });
    return NextResponse.json({
      success: true,
      tool: { key: TOOL_KEY, name: TOOL_NAME },
      member: { name: access.user.name, email: access.user.email },
      data,
    });
  } catch (error) {
    console.error("Gagal memuat dokumen SOP:", error);
    return jsonError("Dokumen SOP gagal dimuat.", 500);
  }
}

export async function POST(request: NextRequest) {
  try {
    const access = await getMember(request);
    if ("error" in access) return access.error;
    const body = await request.json().catch(() => null);
    const title = typeof body?.title === "string" ? body.title.trim().slice(0, 140) : "";
    const templateId = typeof body?.templateId === "string" ? body.templateId.trim().slice(0, 80) : "";
    const category = typeof body?.category === "string" ? body.category.trim().slice(0, 80) : "";
    const content = typeof body?.content === "string" ? body.content.trim().slice(0, 30000) : "";
    const id = typeof body?.id === "string" ? body.id.trim() : "";
    if (!title || !templateId || !category || content.length < 30) {
      return jsonError("Judul, kategori, dan isi SOP wajib dilengkapi.", 400);
    }
    const inputData = { templateId, category };
    const resultData = { content };
    if (id) {
      const existing = await prisma.businessToolWorkspace.findFirst({
        where: { id, userId: access.user.id, toolKey: TOOL_KEY },
        select: { id: true },
      });
      if (!existing) return jsonError("Dokumen SOP tidak ditemukan.", 404);
      const data = await prisma.businessToolWorkspace.update({
        where: { id },
        data: { title, inputData, resultData },
        select: { id: true, title: true, inputData: true, resultData: true, createdAt: true, updatedAt: true },
      });
      return NextResponse.json({ success: true, message: "Dokumen SOP berhasil diperbarui.", data });
    }
    const data = await prisma.businessToolWorkspace.create({
      data: { id: randomUUID(), userId: access.user.id, toolKey: TOOL_KEY, title, inputData, resultData },
      select: { id: true, title: true, inputData: true, resultData: true, createdAt: true, updatedAt: true },
    });
    return NextResponse.json({ success: true, message: "Dokumen SOP berhasil disimpan.", data }, { status: 201 });
  } catch (error) {
    console.error("Gagal menyimpan dokumen SOP:", error);
    return jsonError("Dokumen SOP gagal disimpan.", 500);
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
      return NextResponse.json({ success: true, deletedCount: deleted.count, message: "Seluruh dokumen SOP berhasil dihapus." });
    }
    const id = typeof body?.id === "string" ? body.id.trim() : "";
    if (!id) return jsonError("ID dokumen tidak valid.", 400);
    const deleted = await prisma.businessToolWorkspace.deleteMany({ where: { id, userId: access.user.id, toolKey: TOOL_KEY } });
    if (!deleted.count) return jsonError("Dokumen SOP tidak ditemukan.", 404);
    return NextResponse.json({ success: true, message: "Dokumen SOP berhasil dihapus." });
  } catch (error) {
    console.error("Gagal menghapus dokumen SOP:", error);
    return jsonError("Dokumen SOP gagal dihapus.", 500);
  }
}
