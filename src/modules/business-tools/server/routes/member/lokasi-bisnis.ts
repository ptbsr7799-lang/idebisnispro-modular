import { NextRequest, NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { prisma } from "@/modules/database/server/prisma";
import { SESSION_COOKIE, verifySessionToken } from "@/modules/authentication/server/auth";
import { decryptProviderApiKey } from "@/modules/ai-provider/server/credentials";
import { AIProviderError, generateProviderJson } from "@/modules/ai-provider/server/client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function jsonError(message: string, status: number) {
  return NextResponse.json({ success: false, message }, { status });
}

function currentPeriodKey() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit",
  }).formatToParts(new Date());
  const year = parts.find((part) => part.type === "year")?.value || "";
  const month = parts.find((part) => part.type === "month")?.value || "";
  return year + "-" + month;
}

async function getMember(request: NextRequest) {
  const session = verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value);
  if (!session) return { error: jsonError("Silakan login terlebih dahulu.", 401) };
  const user = await prisma.user.findUnique({
    where: { id: session.userId }, select: { id: true, role: true, name: true },
  });
  if (!user || user.role !== "USER") return { error: jsonError("Akun anggota tidak ditemukan.", 401) };
  const entitlement = await prisma.userFeatureEntitlement.findUnique({
    where: { userId_featureKey: { userId: user.id, featureKey: "tools-bisnis-lokasi-bisnis" } },
    select: { id: true },
  });
  if (!entitlement) return { error: jsonError("Anda belum memiliki hak akses AI Lokasi Bisnis. Hubungi Admin untuk meminta akses.", 403) };
  return { user };
}

async function runLocationAI(prompt: string) {
  const [settings, rows] = await Promise.all([
    prisma.aISettings.findUnique({ where: { id: "default" } }),
    prisma.aIProviderConfig.findMany({ where: { isActive: true }, orderBy: [{ priority: "asc" }, { createdAt: "asc" }] }),
  ]);

  const now = new Date();
  const providers: Array<{ id: string; name: string; provider: string; baseUrl: string | null; model: string; apiKey: string; dbId?: string; failures?: number }> = [];
  for (const row of rows) {
    if (row.cooldownUntil && row.cooldownUntil > now) continue;
    try {
      providers.push({
        id: row.id, dbId: row.id, name: row.name, provider: row.provider,
        baseUrl: row.baseUrl, model: row.model,
        apiKey: decryptProviderApiKey(row.encryptedApiKey), failures: row.consecutiveFailures,
      });
    } catch (error) {
      console.error("Gagal membuka kredensial provider AI:", row.id, error);
    }
  }

  const hasGemini = rows.some((row) => row.provider.toUpperCase() === "GEMINI");
  const legacyKey = process.env.GEMINI_API_KEY?.trim();
  if (legacyKey && !hasGemini) {
    providers.push({
      id: "legacy-gemini-location", name: "Gemini ENV", provider: "GEMINI",
      baseUrl: null, model: settings?.model?.trim() || "gemini-3.5-flash-lite", apiKey: legacyKey,
    });
  }
  if (!providers.length) throw new AIProviderError("Belum ada penyedia AI aktif yang siap digunakan. Periksa pengaturan provider AI Admin.", 503);

  const failures: string[] = [];
  for (const provider of providers) {
    try {
      const result = await generateProviderJson(provider, prompt);
      if (provider.dbId) await prisma.aIProviderConfig.update({
        where: { id: provider.dbId },
        data: { consecutiveFailures: 0, cooldownUntil: null, lastError: null, lastFailureAt: null },
      }).catch(() => undefined);
      return { result, provider: provider.name, model: provider.model };
    } catch (error) {
      const status = error instanceof AIProviderError ? error.status : 503;
      const delay = error instanceof AIProviderError ? error.retryAfterMs : 0;
      const nextFailures = (provider.failures || 0) + 1;
      const cooldownMs = delay || (status === 429 ? 5 * 60_000 : status >= 500 ? Math.min(15 * 60_000, nextFailures * 60_000) : 30 * 60_000);
      const detail = (error instanceof Error ? error.message : String(error)).slice(0, 500);
      failures.push(provider.name + ": " + detail);
      if (provider.dbId) await prisma.aIProviderConfig.update({
        where: { id: provider.dbId },
        data: { consecutiveFailures: { increment: 1 }, cooldownUntil: new Date(Date.now() + cooldownMs), lastError: detail, lastFailureAt: new Date() },
      }).catch(() => undefined);
    }
  }
  throw new AIProviderError("Semua penyedia AI gagal: " + failures.join(" | "), 503);
}

function buildPrompt(input: { idea: string; product: string; location: string; audience: string; budget: string }) {
  return [
    "Anda adalah konsultan riset lokasi dan strategi bisnis Indonesia. Buat analisis lokasi bisnis yang praktis, tajam, dan mudah dipahami pemula.",
    "Kembalikan hanya JSON valid tanpa markdown dengan struktur: {ringkasanEksekutif:string, rekomendasiLokasi:[{namaArea:string, alasan:string, kecocokan:string, risiko:string}], ukuranPasar:{segmen:string, estimasi:string, dasarAsumsi:string, tingkatKeyakinan:string}, personaTarget:[{namaPersona:string, profil:string, kebutuhan:string, dayaBeli:string, kebiasaanPembelian:string}], analisisPersaingan:{petaKompetisi:string, pesaingTipikal:string, celahPasar:string}, modelBisnis:{model:string, sumberPendapatan:string, strategiHarga:string, kanalPenjualan:string}, estimasiModalMVP:{rentang:string, rincian:[{komponen:string, estimasi:string}], catatan:string}, rencanaValidasi:[{langkah:string, cara:string, indikatorBerhasil:string}], asumsiDanKeterbatasan:string}.",
    "PENTING: Anda tidak memiliki akses pencarian Google, data lokasi real-time, survei, sensus, maupun direktori usaha. Jangan mengklaim telah memeriksa data aktual atau menyebut angka pasar/kompetitor sebagai fakta. Ukuran pasar, daya beli, biaya dan persaingan wajib berupa estimasi kualitatif atau rentang simulasi yang jelas diberi label ASUMSI. Jika detail lokasi kurang, berikan beberapa tipe area yang layak diteliti dan jelaskan cara verifikasinya. Jangan mengarang nama toko atau jumlah pesaing.",
    "Ide bisnis: " + input.idea,
    "Produk/jasa: " + (input.product || "Belum ditentukan"),
    "Kota/kabupaten/daerah sasaran: " + input.location,
    "Target pelanggan/niche: " + (input.audience || "Bantu tentukan berdasarkan ide"),
    "Perkiraan modal tersedia: " + (input.budget || "Belum ditentukan"),
    "Berikan 2-4 rekomendasi area yang spesifik sejauh informasi memungkinkan, persona yang kontekstual, model bisnis, estimasi modal MVP dan langkah validasi lapangan sebelum menyewa tempat atau mengeluarkan modal besar.",
  ].join("\n\n");
}

export async function GET(request: NextRequest) {
  try {
    const access = await getMember(request);
    if ("error" in access) return access.error;
    const settings = await prisma.businessLocationToolSettings.findUnique({ where: { id: "default" } });
    const periodKey = currentPeriodKey();
    const usage = await prisma.businessLocationToolUsage.findUnique({
      where: { userId_periodKey: { userId: access.user.id, periodKey } },
      select: { usedCount: true },
    });
    return NextResponse.json({
      success: true, enabled: settings?.isEnabled ?? false,
      quota: settings?.monthlyQuota ?? 5, used: usage?.usedCount ?? 0,
      periodKey,
    });
  } catch (error) {
    console.error("Gagal memuat status AI Lokasi Bisnis:", error);
    return jsonError("Status AI Lokasi Bisnis gagal dimuat.", 500);
  }
}

export async function POST(request: NextRequest) {
  let reserved = false;
  let userId = "";
  let periodKey = "";
  try {
    const access = await getMember(request);
    if ("error" in access) return access.error;
    userId = access.user.id;
    const settings = await prisma.businessLocationToolSettings.findUnique({ where: { id: "default" } });
    if (!settings?.isEnabled) return jsonError("AI Lokasi Bisnis belum diaktifkan Admin.", 403);

    const body = await request.json().catch(() => null);
    const input = {
      idea: typeof body?.idea === "string" ? body.idea.trim().slice(0, 1500) : "",
      product: typeof body?.product === "string" ? body.product.trim().slice(0, 1000) : "",
      location: typeof body?.location === "string" ? body.location.trim().slice(0, 250) : "",
      audience: typeof body?.audience === "string" ? body.audience.trim().slice(0, 800) : "",
      budget: typeof body?.budget === "string" ? body.budget.trim().slice(0, 200) : "",
    };
    if (!input.idea || !input.location) return jsonError("Ide bisnis dan kota/daerah sasaran wajib diisi.", 400);

    periodKey = currentPeriodKey();
    const quota = Math.max(1, Math.min(1000, settings.monthlyQuota || 5));
    const rows = await prisma.$queryRaw<Array<{ usedCount: number }>>`
      INSERT INTO "BusinessLocationToolUsage" ("id", "userId", "periodKey", "usedCount", "createdAt", "updatedAt")
      VALUES (${randomUUID()}, ${userId}, ${periodKey}, 1, NOW(), NOW())
      ON CONFLICT ("userId", "periodKey")
      DO UPDATE SET "usedCount" = "BusinessLocationToolUsage"."usedCount" + 1, "updatedAt" = NOW()
      WHERE "BusinessLocationToolUsage"."usedCount" < ${quota}
      RETURNING "usedCount"
    `;
    if (!rows.length) return jsonError("Kuota AI Lokasi Bisnis bulan ini sudah habis.", 429);
    reserved = true;

    const generated = await runLocationAI(buildPrompt(input));
    const saved = await prisma.businessToolWorkspace.create({
      data: {
        id: randomUUID(), userId, toolKey: "tools-bisnis-lokasi-bisnis",
        title: "Analisis Lokasi: " + input.idea.slice(0, 90),
        inputData: input as Prisma.InputJsonValue, resultData: generated.result as unknown as Prisma.InputJsonValue,
      },
      select: { id: true, createdAt: true },
    });
    return NextResponse.json({
      success: true, result: generated.result, provider: generated.provider, model: generated.model,
      savedId: saved.id, usage: { used: rows[0].usedCount, quota, periodKey },
    });
  } catch (error) {
    if (reserved && userId && periodKey) {
      await prisma.businessLocationToolUsage.updateMany({
        where: { userId, periodKey, usedCount: { gt: 0 } },
        data: { usedCount: { decrement: 1 } },
      }).catch((refundError) => console.error("Gagal mengembalikan kuota AI Lokasi Bisnis:", refundError));
    }
    const status = error instanceof AIProviderError ? error.status : 500;
    console.error("Gagal membuat analisis AI Lokasi Bisnis:", error);
    return jsonError(error instanceof Error ? error.message : "Analisis lokasi bisnis gagal dibuat.", status);
  }
}
