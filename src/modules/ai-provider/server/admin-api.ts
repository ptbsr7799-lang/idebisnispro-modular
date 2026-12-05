import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import type { AIProviderConfig as ProviderConfigRow } from "@prisma/client";
import { prisma } from "@/modules/database/server/prisma";
import { SESSION_COOKIE, verifySessionToken } from "@/modules/authentication/server/auth";
import { encryptProviderApiKey } from "@/modules/ai-provider/server/credentials";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const TYPES = ["GEMINI", "OPENAI", "ANTHROPIC", "OPENAI_COMPATIBLE"];

type RequestBody = Record<string, unknown>;

async function admin(request: NextRequest) {
  const session = verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value);
  if (!session) return null;
  const user = await prisma.user.findUnique({ where: { id: session.userId }, select: { id: true, role: true } });
  return user?.role === "ADMIN" ? user : null;
}
function publicConfig(row: ProviderConfigRow) {
  return { id: row.id, name: row.name, provider: row.provider, baseUrl: row.baseUrl, model: row.model,
    isActive: row.isActive, priority: row.priority, hasApiKey: Boolean(row.encryptedApiKey), updatedAt: row.updatedAt };
}
function validate(b: RequestBody) {
  const provider = String(b.provider || "").toUpperCase();
  const name = String(b.name || "").trim().slice(0, 80);
  const model = String(b.model || "").trim().slice(0, 120);
  const baseUrl = typeof b.baseUrl === "string" ? b.baseUrl.trim().slice(0, 500) : "";
  if (!TYPES.includes(provider) || !name || !model) throw new Error("Nama, jenis penyedia, dan model wajib diisi.");
  if (baseUrl && !/^https:\/\//i.test(baseUrl)) throw new Error("Base URL harus menggunakan HTTPS.");
  return { provider, name, model, baseUrl: baseUrl || null };
}

export async function GET(request: NextRequest) {
  if (!await admin(request)) return NextResponse.json({ success: false, message: "Akses khusus admin." }, { status: 403 });
  try {
    const rows = await prisma.aIProviderConfig.findMany({ orderBy: [{ priority: "asc" }, { createdAt: "asc" }] });
    return NextResponse.json({ success: true, providers: rows.map(publicConfig), encryptionConfigured: /^[a-f0-9]{64}$/i.test(process.env.AI_CREDENTIALS_ENCRYPTION_KEY || "") });
  } catch (error) {
    console.error("Gagal membaca penyedia AI:", error);
    return NextResponse.json({ success: false, message: "Konfigurasi penyedia AI gagal dimuat." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const actor = await admin(request);
  if (!actor) return NextResponse.json({ success: false, message: "Akses khusus admin." }, { status: 403 });
  try {
    const b = await request.json() as RequestBody;
    const config = validate(b);
    const apiKey = String(b.apiKey || "").trim();
    if (!apiKey) return NextResponse.json({ success: false, message: "API Key wajib diisi." }, { status: 400 });
    const encryptedApiKey = encryptProviderApiKey(apiKey);
    const priority = typeof b.priority === "number" && Number.isInteger(b.priority) ? b.priority : 100;
    const row = await prisma.aIProviderConfig.create({ data: { id: randomUUID(), ...config, encryptedApiKey,
      isActive: false, priority } });
    return NextResponse.json({ success: true, provider: publicConfig(row), message: "Penyedia AI tersimpan dalam keadaan nonaktif. Jalankan tes koneksi sebelum mengaktifkannya." }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Penyedia AI gagal disimpan.";
    return NextResponse.json({ success: false, message }, { status: 400 });
  }
}

export async function PUT(request: NextRequest) {
  if (!await admin(request)) return NextResponse.json({ success: false, message: "Akses khusus admin." }, { status: 403 });
  try {
    const b = await request.json() as RequestBody;
    const id = String(b.id || "");
    if (!id) return NextResponse.json({ success: false, message: "ID penyedia tidak valid." }, { status: 400 });
    const current = await prisma.aIProviderConfig.findUnique({ where: { id } });
    if (!current) return NextResponse.json({ success: false, message: "Penyedia AI tidak ditemukan." }, { status: 404 });
    const config = validate({ ...current, ...b });
    const apiKey = String(b.apiKey || "").trim();
    const encryptedApiKey = apiKey ? encryptProviderApiKey(apiKey) : current.encryptedApiKey;
    const row = await prisma.aIProviderConfig.update({ where: { id }, data: {
      ...config, encryptedApiKey, isActive: b.isActive === undefined ? current.isActive : b.isActive === true,
      priority: typeof b.priority === "number" && Number.isInteger(b.priority) ? b.priority : current.priority,
    } });
    return NextResponse.json({ success: true, provider: publicConfig(row), message: "Konfigurasi penyedia AI diperbarui." });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Penyedia AI gagal diperbarui.";
    return NextResponse.json({ success: false, message }, { status: 400 });
  }
}

export async function DELETE(request: NextRequest) {
  if (!await admin(request)) return NextResponse.json({ success: false, message: "Akses khusus admin." }, { status: 403 });
  try {
    const id = request.nextUrl.searchParams.get("id") || "";
    if (!id) return NextResponse.json({ success: false, message: "ID penyedia tidak valid." }, { status: 400 });
    await prisma.aIProviderConfig.delete({ where: { id } });
    return NextResponse.json({ success: true, message: "Penyedia AI dihapus." });
  } catch (error) {
    console.error("Gagal menghapus penyedia AI:", error);
    return NextResponse.json({ success: false, message: "Penyedia AI gagal dihapus." }, { status: 500 });
  }
}
