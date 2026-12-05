import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/modules/database/server/prisma";
import { SESSION_COOKIE, verifySessionToken } from "@/modules/authentication/server/auth";
import { decryptProviderApiKey } from "@/modules/ai-provider/server/credentials";
import { generateProviderJson, type AIProviderConfigInput } from "@/modules/ai-provider/server/client";

export const runtime = "nodejs";
export const maxDuration = 120;

async function isAdmin(request: NextRequest) {
  const session = verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value);
  if (!session) return false;
  const user = await prisma.user.findUnique({ where: { id: session.userId }, select: { role: true } });
  return user?.role === "ADMIN";
}

export async function POST(request: NextRequest) {
  if (!await isAdmin(request)) return NextResponse.json({ success: false, message: "Akses khusus admin." }, { status: 403 });
  try {
    const body = await request.json() as Record<string, unknown>;
    const id = String(body.id || "");
    let config: AIProviderConfigInput;
    if (id) {
      const saved = await prisma.aIProviderConfig.findUnique({ where: { id } });
      if (!saved) return NextResponse.json({ success: false, message: "Penyedia tidak ditemukan." }, { status: 404 });
      config = { ...saved, apiKey: decryptProviderApiKey(saved.encryptedApiKey) };
    } else {
      const apiKey = String(body.apiKey || "").trim();
      if (!apiKey) return NextResponse.json({ success: false, message: "API Key wajib diisi untuk tes." }, { status: 400 });
      config = { id: "test", name: String(body.name || "Tes koneksi"), provider: String(body.provider || ""),
        baseUrl: typeof body.baseUrl === "string" ? body.baseUrl : null, model: String(body.model || ""), apiKey };
    }
    const result = await generateProviderJson(config, 'Balas hanya JSON valid: {"connection":"ok"}');
    return NextResponse.json({ success: true, message: "Koneksi berhasil. Model menghasilkan respons JSON.", sample: result });
  } catch (error) {
    console.error("Tes koneksi penyedia AI gagal:", error);
    return NextResponse.json({ success: false, message: error instanceof Error ? error.message.slice(0, 800) : "Tes koneksi gagal." }, { status: 400 });
  }
}
