import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { appendFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { prisma } from "@/modules/database/server/prisma";
import { SESSION_COOKIE, verifySessionToken } from "@/modules/authentication/server/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TOOL_KEY = "tools-bisnis-bmc-validasi";
const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash";

function resolveGeminiModel(configured?: string | null): string {
  const value = configured?.trim();
  if (!value || value === "gemini-2.5-flash" || value === "gemini-3.8-flash") return DEFAULT_GEMINI_MODEL;
  return value;
}
const FIELDS = [
  "customerSegments", "valuePropositions", "channels", "customerRelationships",
  "revenueStreams", "keyResources", "keyActivities", "keyPartnerships",
  "costStructure", "problem", "solution", "targetMarket", "competitors",
  "uniqueValue", "validationMethod", "validationResult", "nextAction"
] as const;

function jsonError(message: string, status: number) {
  return NextResponse.json({ success: false, message }, { status });
}

const GEMINI_RETRYABLE_STATUSES = new Set([429, 500, 503]);
const GEMINI_MAX_ATTEMPTS = 2;

function getRetryDelayMs(response: Response): number {
  const retryAfter = response.headers.get("retry-after");
  if (retryAfter) {
    const seconds = Number(retryAfter);
    const requestedMs = Number.isFinite(seconds)
      ? seconds * 1000
      : Math.max(0, Date.parse(retryAfter) - Date.now());
    if (Number.isFinite(requestedMs)) return Math.min(5000, Math.max(0, requestedMs));
  }
  return 1500;
}

async function fetchGeminiWithRetry(
  url: string,
  init: RequestInit,
  timeoutMs: number,
): Promise<{ response: Response; attempts: number }> {
  for (let attempt = 1; attempt <= GEMINI_MAX_ATTEMPTS; attempt++) {
    const response = await fetch(url, { ...init, signal: AbortSignal.timeout(timeoutMs) });
    if (!GEMINI_RETRYABLE_STATUSES.has(response.status) || attempt === GEMINI_MAX_ATTEMPTS) {
      return { response, attempts: attempt };
    }
    const delayMs = getRetryDelayMs(response);
    await response.body?.cancel().catch(() => undefined);
    if (delayMs > 0) await new Promise(resolve => setTimeout(resolve, delayMs));
  }
  throw new Error("Gemini request ended without a response.");
}

type AiDiagnostic = {
  timestamp: string;
  event: "analysis_success" | "analysis_failure";
  provider: "gemini";
  model: string;
  httpStatus?: number;
  durationMs?: number;
  errorCode?: string;
  errorStatus?: string;
  errorMessage?: string;
  providerError?: unknown;
  stage?: "provider_request" | "provider_response" | "parse_response" | "save_result";
  promptChars?: number;
  responseChars?: number;
  timeoutMs?: number;
  errorName?: string;
};

function redactSecrets(value: string): string {
  return value
    .replace(/AIza[0-9A-Za-z_-]{20,}/g, "[REDACTED_API_KEY]")
    .replace(/([?&]key=)[^&\s]+/gi, "$1[REDACTED]")
    .slice(0, 8000);
}

async function writeAiDiagnostic(entry: AiDiagnostic) {
  try {
    const directory = path.join(process.cwd(), "logs");
    await mkdir(directory, { recursive: true });
    const safeEntry = {
      ...entry,
      errorMessage: entry.errorMessage ? redactSecrets(entry.errorMessage) : undefined,
      providerError: entry.providerError === undefined
        ? undefined
        : redactSecrets(JSON.stringify(entry.providerError)),
    };
    await appendFile(path.join(directory, "ai-provider.log"), JSON.stringify(safeEntry) + "\n", {
      encoding: "utf8",
      mode: 0o600,
    });
  } catch (logError) {
    console.error("Gagal menulis log diagnostik AI:", logError);
  }
}

async function getMember(request: NextRequest) {
  const session = verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value);
  if (!session) return { error: jsonError("Silakan login terlebih dahulu.", 401) };
  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { id: true, name: true, email: true, role: true },
  });
  if (!user || user.role !== "USER") return { error: jsonError("Akun anggota tidak ditemukan.", 401) };
  // AI Ide Generator adalah layanan terpisah di header dan dikendalikan
  // secara global oleh AISettings.isEnabled, bukan entitlement Tools Bisnis.
  return { user };
}

function parseInput(value: unknown): Record<string, string> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const source = value as Record<string, unknown>;
  const result: Record<string, string> = {};
  for (const field of FIELDS) {
    const raw = source[field];
    if (raw !== undefined && typeof raw !== "string") return null;
    result[field] = typeof raw === "string" ? raw.trim().slice(0, 3000) : "";
  }
  if (!result.customerSegments && !result.valuePropositions && !result.problem) return null;
  return result;
}

export async function GET(request: NextRequest) {
  try {
    const access = await getMember(request);
    if ("error" in access) return access.error;
    const [data, activeJob] = await Promise.all([
      prisma.businessToolWorkspace.findMany({
        where: { userId: access.user.id, toolKey: TOOL_KEY },
        orderBy: { updatedAt: "desc" },
        take: 50,
        select: { id: true, title: true, inputData: true, resultData: true, createdAt: true, updatedAt: true },
      }),
      prisma.businessToolAnalysisJob.findFirst({
        where: { userId: access.user.id, toolKey: TOOL_KEY, status: { in: ["QUEUED", "PROCESSING", "RETRY", "REFUND_PENDING"] } },
        orderBy: { createdAt: "desc" },
        select: { id: true, title: true, status: true, currentStage: true, nextRunAt: true, lastError: true },
      }),
    ]);
    return NextResponse.json({ success: true, data, activeJob });
  } catch (error) {
    console.error("Gagal memuat BMC:", error);
    return jsonError("Data BMC gagal dimuat.", 500);
  }
}

export async function POST(request: NextRequest) {
  try {
    const access = await getMember(request);
    if ("error" in access) return access.error;
    const body = await request.json().catch(() => null);
    if (body?.action === "ANALYZE_STAGED") {
      const title = (typeof body.title === "string" ? body.title.trim() : "").slice(0, 120);
      const description = (typeof body.description === "string" ? body.description.trim() : "").slice(0, 5000);
      if (!title || !description) return jsonError("Judul dan deskripsi ide bisnis wajib diisi.", 400);
      const settings = await prisma.aISettings.findUnique({ where: { id: "default" } });
      if (settings?.isEnabled === false) return jsonError("Generator AI sedang dinonaktifkan Admin.", 403);
      // Ketersediaan provider diperiksa saat proses dimulai melalui konfigurasi Admin/ENV.
      const cost = Math.max(1, settings?.pointsPerAnalysis ?? 10);
      const analysisRef = randomUUID();
      const jobId = randomUUID();
      const walletResult = await prisma.$transaction(async tx => {
        await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${access.user.id} FOR UPDATE`;
        const activeJob = await tx.businessToolAnalysisJob.findFirst({
          where: { userId: access.user.id, toolKey: TOOL_KEY, status: { in: ["QUEUED", "PROCESSING", "RETRY", "REFUND_PENDING"] } },
          orderBy: { createdAt: "desc" },
        });
        if (activeJob) return { ok: false as const, activeJob };
        const now = new Date();
        const jakarta = new Date(now.getTime() + 7 * 60 * 60 * 1000);
        const key = jakarta.getUTCFullYear() + "-" + String(jakarta.getUTCMonth() + 1).padStart(2, "0");
        const expires = new Date(Date.UTC(jakarta.getUTCFullYear(), jakarta.getUTCMonth() + 1, 1) - 7 * 60 * 60 * 1000);
        const quota = Math.max(0, settings?.monthlyFreePoints ?? 50);
        const recentAnalyses = await tx.pointTransaction.findMany({
          where: { userId: access.user.id, type: "AI_ANALYSIS", referenceId: { not: null }, createdAt: { gte: new Date(now.getTime() - 60 * 60 * 1000) } },
          distinct: ["referenceId"], select: { referenceId: true },
        });
        if (recentAnalyses.length >= 5) return { ok: false as const, limited: true, wallet: await tx.pointWallet.findUnique({ where: { userId: access.user.id } }) };
        let wallet = await tx.pointWallet.findUnique({ where: { userId: access.user.id } });
        if (!wallet) {
          wallet = await tx.pointWallet.create({ data: { id: randomUUID(), userId: access.user.id, freeBalance: quota, freePeriodKey: key, freeExpiresAt: expires } });
          if (quota > 0) await tx.pointTransaction.create({ data: { id: randomUUID(), userId: access.user.id, walletId: wallet.id, type: "MONTHLY_GRANT", bucket: "FREE", delta: quota, description: "Kuota poin gratis bulanan " + key, expiresAt: expires } });
        } else if (wallet.freePeriodKey !== key) {
          const old = wallet.freeBalance;
          wallet = await tx.pointWallet.update({ where: { id: wallet.id }, data: { freeBalance: quota, freePeriodKey: key, freeExpiresAt: expires } });
          if (old > 0) await tx.pointTransaction.create({ data: { id: randomUUID(), userId: access.user.id, walletId: wallet.id, type: "EXPIRED", bucket: "FREE", delta: -old, description: "Poin gratis periode sebelumnya hangus pada akhir bulan." } });
          if (quota > 0) await tx.pointTransaction.create({ data: { id: randomUUID(), userId: access.user.id, walletId: wallet.id, type: "MONTHLY_GRANT", bucket: "FREE", delta: quota, description: "Kuota poin gratis bulanan " + key, expiresAt: expires } });
        }
        if (wallet.freeBalance + wallet.purchasedBalance < cost) return { ok: false as const, limited: false, wallet };
        const freeUsed = Math.min(wallet.freeBalance, cost);
        const paidUsed = cost - freeUsed;
        const updated = await tx.pointWallet.update({ where: { id: wallet.id }, data: { freeBalance: { decrement: freeUsed }, purchasedBalance: { decrement: paidUsed } } });
        if (freeUsed) await tx.pointTransaction.create({ data: { id: randomUUID(), userId: access.user.id, walletId: wallet.id, type: "AI_ANALYSIS", bucket: "FREE", delta: -freeUsed, referenceId: analysisRef, description: "Biaya analisis AI bertahap: " + title } });
        if (paidUsed) await tx.pointTransaction.create({ data: { id: randomUUID(), userId: access.user.id, walletId: wallet.id, type: "AI_ANALYSIS", bucket: "PURCHASED", delta: -paidUsed, referenceId: analysisRef, description: "Biaya analisis AI bertahap: " + title } });
        const job = await tx.businessToolAnalysisJob.create({
          data: {
            id: jobId, userId: access.user.id, toolKey: TOOL_KEY, title,
            inputData: { title, description }, currentStage: 1, status: "QUEUED",
            pointReferenceId: analysisRef, pointsCost: cost,
            freePointsDebited: freeUsed, purchasedPointsDebited: paidUsed,
          },
          select: { id: true, title: true, status: true, currentStage: true, nextRunAt: true },
        });
        return { ok: true as const, wallet: updated, job };
      });
      if (!walletResult.ok) {
        if ("activeJob" in walletResult) {
          return NextResponse.json({ success: true, message: "Anda masih memiliki analisis yang sedang berjalan.", job: walletResult.activeJob });
        }
        if (walletResult.limited) return jsonError("Batas penggunaan tercapai: maksimal 5 analisis dalam 1 jam. Silakan coba kembali nanti.", 429);
        const balance = walletResult.wallet ? walletResult.wallet.freeBalance + walletResult.wallet.purchasedBalance : 0;
        return NextResponse.json({ success: false, message: "Poin tidak mencukupi. Silakan beli poin untuk melanjutkan.", balance }, { status: 402 });
      }
      return NextResponse.json({
        success: true,
        message: "Analisis dimulai. Setiap tahap akan disimpan otomatis sehingga proses dapat dilanjutkan jika halaman ditutup.",
        job: walletResult.job,
        wallet: { freeBalance: walletResult.wallet.freeBalance, purchasedBalance: walletResult.wallet.purchasedBalance },
      }, { status: 202 });
    }
    if (body?.action === "ANALYZE") {
      const title = (typeof body.title === "string" ? body.title.trim() : "").slice(0, 120);
      const description = (typeof body.description === "string" ? body.description.trim() : "").slice(0, 5000);
      if (!title || !description) return jsonError("Judul dan deskripsi ide bisnis wajib diisi.", 400);
      const settings = await prisma.aISettings.findUnique({ where: { id: "default" } });
      if (settings?.isEnabled === false) return jsonError("Generator AI sedang dinonaktifkan Admin.", 403);
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        await writeAiDiagnostic({ timestamp: new Date().toISOString(), event: "analysis_failure", provider: "gemini", model: resolveGeminiModel(settings?.model), errorMessage: "GEMINI_API_KEY is not configured on the server." });
        return jsonError("Layanan AI belum dikonfigurasi. Hubungi Admin.", 503);
      }
      const cost = Math.max(1, settings?.pointsPerAnalysis ?? 10);
      const analysisRef = randomUUID();
      const walletResult = await prisma.$transaction(async tx => {
        await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${access.user.id} FOR UPDATE`;
        const now = new Date();
        const jakarta = new Date(now.getTime() + 7 * 60 * 60 * 1000);
        const key = jakarta.getUTCFullYear() + "-" + String(jakarta.getUTCMonth() + 1).padStart(2, "0");
        const expires = new Date(Date.UTC(jakarta.getUTCFullYear(), jakarta.getUTCMonth() + 1, 1) - 7 * 60 * 60 * 1000);
        const quota = Math.max(0, settings?.monthlyFreePoints ?? 50);
        const recentAnalyses = await tx.pointTransaction.findMany({ where: { userId: access.user.id, type: "AI_ANALYSIS", referenceId: { not: null }, createdAt: { gte: new Date(now.getTime() - 60 * 60 * 1000) } }, distinct: ["referenceId"], select: { referenceId: true } });
        if (recentAnalyses.length >= 5) return { ok: false as const, limited: true, wallet: await tx.pointWallet.findUnique({ where: { userId: access.user.id } }) };
        let wallet = await tx.pointWallet.findUnique({ where: { userId: access.user.id } });
        if (!wallet) {
          wallet = await tx.pointWallet.create({ data: { id: randomUUID(), userId: access.user.id, freeBalance: quota, freePeriodKey: key, freeExpiresAt: expires } });
          if (quota > 0) await tx.pointTransaction.create({ data: { id: randomUUID(), userId: access.user.id, walletId: wallet.id, type: "MONTHLY_GRANT", bucket: "FREE", delta: quota, description: "Kuota poin gratis bulanan " + key, expiresAt: expires } });
        } else if (wallet.freePeriodKey !== key) {
          const old = wallet.freeBalance;
          wallet = await tx.pointWallet.update({ where: { id: wallet.id }, data: { freeBalance: quota, freePeriodKey: key, freeExpiresAt: expires } });
          if (old > 0) await tx.pointTransaction.create({ data: { id: randomUUID(), userId: access.user.id, walletId: wallet.id, type: "EXPIRED", bucket: "FREE", delta: -old, description: "Poin gratis periode sebelumnya hangus pada akhir bulan." } });
          if (quota > 0) await tx.pointTransaction.create({ data: { id: randomUUID(), userId: access.user.id, walletId: wallet.id, type: "MONTHLY_GRANT", bucket: "FREE", delta: quota, description: "Kuota poin gratis bulanan " + key, expiresAt: expires } });
        }
        if (wallet.freeBalance + wallet.purchasedBalance < cost) return { ok: false as const, limited: false, wallet };
        const freeUsed = Math.min(wallet.freeBalance, cost);
        const paidUsed = cost - freeUsed;
        const updated = await tx.pointWallet.update({ where: { id: wallet.id }, data: { freeBalance: { decrement: freeUsed }, purchasedBalance: { decrement: paidUsed } } });
        if (freeUsed) await tx.pointTransaction.create({ data: { id: randomUUID(), userId: access.user.id, walletId: wallet.id, type: "AI_ANALYSIS", bucket: "FREE", delta: -freeUsed, referenceId: analysisRef, description: "Biaya analisis AI: " + title } });
        if (paidUsed) await tx.pointTransaction.create({ data: { id: randomUUID(), userId: access.user.id, walletId: wallet.id, type: "AI_ANALYSIS", bucket: "PURCHASED", delta: -paidUsed, referenceId: analysisRef, description: "Biaya analisis AI: " + title } });
        return { ok: true as const, wallet: updated, freeUsed, paidUsed };
      });
      if (!walletResult.ok) { if (walletResult.limited) return jsonError("Batas penggunaan tercapai: maksimal 5 analisis dalam 1 jam. Silakan coba kembali nanti.", 429); const balance = walletResult.wallet ? walletResult.wallet.freeBalance + walletResult.wallet.purchasedBalance : 0; return NextResponse.json({ success: false, message: "Poin tidak mencukupi. Silakan beli poin untuk melanjutkan.", balance }, { status: 402 }); }
      const model = resolveGeminiModel(settings?.model);
      const analysisStartedAt = Date.now();
      const timeoutMs = 90000;
      let diagnosticWritten = false;
      let stage: AiDiagnostic["stage"] = "provider_request";
      let promptChars = 0;
      let responseChars = 0;
      try {
        const prompt = [
          "Anda adalah konsultan bisnis praktis untuk calon pengusaha pemula di Indonesia. Tugas Anda mengubah ide sederhana menjadi BUSINESS BLUEPRINT yang ringkas, mencerahkan, realistis, dan dapat langsung ditindaklanjuti.",
          "Pengguna mungkin belum memahami bisnis, belum tahu target pelanggan, modal, operasional, atau cara menjual. Jangan menganggap mereka sudah tahu. Buka wawasan dengan menjelaskan peluang dan pilihan yang masuk akal menggunakan bahasa sederhana, tanpa jargon yang tidak dijelaskan.",
          "Pondasi blueprint wajib mencakup: (1) peluang dan konsep bisnis, (2) HOW TO FUND: modal dan keuangan, (3) HOW TO OPERATE: operasional, (4) HOW TO SELL: pemasaran dan penjualan, (5) mitigasi risiko, masalah dan solusi, (6) peta aksi. Gunakan esensi BMC sebagai referensi untuk pelanggan, nilai/solusi, saluran, pendapatan, sumber daya, aktivitas, mitra dan biaya, tetapi jangan menjadikan sembilan elemen BMC sebagai laporan utama.",
          "Berikan rekomendasi yang spesifik untuk ide pengguna, bukan template generik. Prioritaskan cara memulai sederhana, biaya rendah, mendapatkan pelanggan pertama, dan menguji kesediaan membayar sebelum investasi besar.",
          "Jangan mengarang data pasar, harga kompetitor, biaya aktual, permintaan, atau bukti pelanggan. Pisahkan informasi dari pengguna, analisis/inferensi, dan asumsi yang harus diuji. Jika data tidak tersedia, berikan cara praktis untuk mendapatkannya. Semua angka yang dibuat harus diberi label SIMULASI/ASUMSI, sertakan dasar hitung dan hal yang belum diperhitungkan. Jangan menjanjikan bisnis pasti laku atau profit.",
          "Keluaran harus singkat dan padat, setara sekitar 4-6 halaman dokumen. Hindari pengulangan, paragraf panjang, teori umum, dan daftar yang terlalu banyak. Setiap bagian harus menjawab: apa yang perlu dipahami, rekomendasi untuk ide ini, dan apa tindakan konkretnya.",
          "Kembalikan HANYA JSON valid tanpa markdown dengan struktur persis berikut:",
          "{",
          ' "ringkasan":{"namaKonsep":"...","gambaranBisnis":"...","peluangUtama":"...","empatPondasi":"...","modalAwalIndikatif":"...","langkahPertama":"...","statusData":"Jelaskan mana fakta dari pengguna dan mana asumsi."},',
          ' "peluangBisnis":{"masalahPelanggan":"...","calonPelangganUtama":"...","solusiProdukJasa":"...","nilaiPembeda":"...","caraBisnisMenghasilkanUang":"...","modelBisnisYangDisarankan":"...","peluangPengembangan":"...","halYangPerluDibuktikan":"..."},',
          ' "howToFund":{"kebutuhanModalAwal":"...","rincianPenggunaanModal":[{"kebutuhan":"...","estimasi":"...","dasarEstimasi":"..."}],"pilihanSumberModal":[{"sumber":"Modal sendiri/Mitra/Pre-order/Pinjaman/Investor atau pilihan relevan","kelebihan":"...","catatanRisiko":"..."}],"biayaOperasionalUtama":["..."],"caraMenentukanHarga":"...","simulasiKeuangan":{"hargaJualPerUnit":"...","biayaVariabelPerUnit":"...","marginKontribusi":"...","biayaTetapBulanan":"...","perkiraanBep":"...","contohOmzetDanLaba":"...","catatanAsumsi":"..."},"saranPengelolaanKas":"..."},',
          ' "howToOperate":{"produkAtauLayananAwal":"...","sumberDayaYangDibutuhkan":["..."],"pemasokAtauMitraPenting":["..."],"alurOperasional":[{"urutan":"1","tahap":"...","caraMelakukan":"..."}],"standarKualitas":"...","pelayananPelanggan":"...","caraMemulaiDalamSkalaKecil":"..."},',
          ' "howToSell":{"targetPelangganPrioritas":"...","positioningDanPesanPenawaran":"...","kanalPenjualanPrioritas":[{"kanal":"...","alasan":"...","langkahAwal":"..."}],"strategiMendapatkanPelangganPertama":"...","contohPenawaran":"...","strategiPembelianUlang":"...","targetPenjualanAwal":"...","indikatorPenjualan":"..."},',
          ' "riskMitigation":[{"risikoAtauMasalah":"...","dampak":"...","pencegahan":"...","solusiJikaTerjadi":"...","tandaPeringatan":"..."}],',
          ' "actionBlueprint":{"prioritasSebelumMulai":["..."],"rencana7Hari":[{"hari":"...","tindakan":"...","hasilYangDiharapkan":"..."}],"rencanaHari8Sampai30":[{"periode":"...","tindakan":"...","hasilYangDiharapkan":"..."}],"indikatorKeberhasilan":["..."],"keputusanLanjutAtauPerbaiki":"...","langkahBerikutnya":"..."}',
          "}",
          "Batas isi: maksimal 3 segmen pelanggan, 5 kebutuhan modal, 4 sumber daya, 5 tahap operasional, 3 kanal penjualan, 5 risiko, 5 tindakan awal, 5 tindakan lanjutan, dan 5 indikator. Gunakan kalimat langsung dan mudah dipahami. Hindari membuat rencana yang membutuhkan modal besar kecuali memang relevan dan jelaskan alternatif lebih ringan.",
          "Untuk simulasi keuangan, jangan menyebut omzet sebagai laba. Margin kontribusi = harga jual dikurangi biaya variabel per unit. BEP unit = biaya tetap dibagi margin kontribusi per unit jika margin positif. Jika data tidak cukup, tampilkan rumus dan contoh ilustratif yang diberi label asumsi, jangan memalsukan presisi.",
          "Jika ide masih terlalu luas, pilih satu segmen pelanggan dan satu penawaran awal paling realistis, lalu jelaskan bahwa itu hipotesis yang perlu diuji. Akhiri dengan tindakan yang dapat dilakukan pengguna, bukan sekadar motivasi.",
          "JUDUL IDE: " + title,
          "DESKRIPSI IDE DAN KONTEKS PENGGUNA: " + description,
         ].join("\n");
        promptChars = prompt.length;
        const { response: aiResponse } = await fetchGeminiWithRetry(
          "https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(model) + ":generateContent?key=" + encodeURIComponent(apiKey),
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents: [{ parts: [{ text: prompt }] }],
              generationConfig: { responseMimeType: "application/json", temperature: 0.3, maxOutputTokens: 5500 },
            }),
          },
          timeoutMs,
        );
        if (!aiResponse.ok) {
          const bodyText = await aiResponse.text().catch(() => "");
          let providerError: unknown = bodyText.slice(0, 6000);
          try { providerError = JSON.parse(bodyText); } catch { /* respons bukan JSON */ }
          const payload = providerError && typeof providerError === "object" ? providerError as Record<string, unknown> : {};
          const details = payload.error && typeof payload.error === "object" ? payload.error as Record<string, unknown> : {};
          await writeAiDiagnostic({
            timestamp: new Date().toISOString(), event: "analysis_failure", provider: "gemini",
            model, httpStatus: aiResponse.status, durationMs: Date.now() - analysisStartedAt,
            stage, promptChars, responseChars, timeoutMs,
            errorCode: details.code !== undefined ? String(details.code) : undefined,
            errorStatus: typeof details.status === "string" ? details.status : undefined,
            errorMessage: typeof details.message === "string" ? details.message : "Gemini API request failed",
            providerError,
          });
          diagnosticWritten = true;
          throw new Error("Gemini API HTTP " + aiResponse.status);
        }
        stage = "provider_response";
        const aiJson = await aiResponse.json();
        const raw = aiJson?.candidates?.[0]?.content?.parts?.map((part: { text?: string }) => part.text || "").join("") || "";
        responseChars = raw.length;
        if (!raw) throw new Error("Respons AI kosong.");
        stage = "parse_response";
        let resultData: unknown;
        try { resultData = JSON.parse(raw.replace(/^```json\s*/i, "").replace(/```$/, "")); }
        catch { throw new Error("Respons Gemini bukan JSON valid."); }
        stage = "save_result";
        const saved = await prisma.businessToolWorkspace.create({ data: { id: randomUUID(), userId: access.user.id, toolKey: TOOL_KEY, title, inputData: { title, description }, resultData: resultData as Prisma.InputJsonValue } });
        await writeAiDiagnostic({
          timestamp: new Date().toISOString(), event: "analysis_success", provider: "gemini",
          model, httpStatus: aiResponse.status, durationMs: Date.now() - analysisStartedAt,
          stage, promptChars, responseChars, timeoutMs,
        });
        diagnosticWritten = true;
        return NextResponse.json({ success: true, message: "Analisis selesai. " + cost + " poin digunakan.", data: saved, wallet: { freeBalance: walletResult.wallet.freeBalance, purchasedBalance: walletResult.wallet.purchasedBalance } });
      } catch (error) {
        console.error("AI analysis failed:", error);
        if (!diagnosticWritten) {
          await writeAiDiagnostic({
            timestamp: new Date().toISOString(), event: "analysis_failure", provider: "gemini",
            model, durationMs: Date.now() - analysisStartedAt,
            stage, promptChars, responseChars, timeoutMs,
            errorName: error instanceof Error ? error.name : undefined,
            errorMessage: error instanceof Error ? error.message : String(error),
          });
        }
        await prisma.$transaction(async tx => {
          const wallet = await tx.pointWallet.findUnique({ where: { userId: access.user.id } });
          if (!wallet) return;
          await tx.pointWallet.update({ where: { id: wallet.id }, data: { freeBalance: { increment: walletResult.freeUsed }, purchasedBalance: { increment: walletResult.paidUsed } } });
          if (walletResult.freeUsed) await tx.pointTransaction.create({ data: { id: randomUUID(), userId: access.user.id, walletId: wallet.id, type: "REFUND", bucket: "FREE", delta: walletResult.freeUsed, description: "Pengembalian poin karena analisis AI gagal." } });
          if (walletResult.paidUsed) await tx.pointTransaction.create({ data: { id: randomUUID(), userId: access.user.id, walletId: wallet.id, type: "REFUND", bucket: "PURCHASED", delta: walletResult.paidUsed, description: "Pengembalian poin karena analisis AI gagal." } });
        });
        return jsonError("Analisis AI gagal. Poin telah dikembalikan. Silakan coba lagi.", 502);
      }
    }
    const input = parseInput(body?.inputData);
    if (!input) return jsonError("Isi minimal Segmen Pelanggan, Proposisi Nilai, atau Masalah Pelanggan.", 400);
    const title = (typeof body?.title === "string" ? body.title.trim() : "").slice(0, 120) || "Rancangan Bisnis Baru";
    const id = typeof body?.id === "string" ? body.id.trim() : "";
    if (id) {
      const existing = await prisma.businessToolWorkspace.findFirst({
        where: { id, userId: access.user.id, toolKey: TOOL_KEY },
        select: { id: true },
      });
      if (!existing) return jsonError("Rancangan tidak ditemukan.", 404);
      const data = await prisma.businessToolWorkspace.update({
        where: { id },
        data: { title, inputData: input, resultData: {} },
        select: { id: true, title: true, inputData: true, resultData: true, createdAt: true, updatedAt: true },
      });
      return NextResponse.json({ success: true, message: "Rancangan berhasil diperbarui.", data });
    }
    const data = await prisma.businessToolWorkspace.create({
      data: { id: randomUUID(), userId: access.user.id, toolKey: TOOL_KEY, title, inputData: input, resultData: {} },
      select: { id: true, title: true, inputData: true, resultData: true, createdAt: true, updatedAt: true },
    });
    return NextResponse.json({ success: true, message: "Rancangan berhasil disimpan.", data }, { status: 201 });
  } catch (error) {
    console.error("Gagal menyimpan BMC:", error);
    return jsonError("Rancangan gagal disimpan.", 500);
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
        message: String(deleted.count) + " rancangan BMC berhasil dihapus. Hak akses tool tetap aktif.",
      });
    }
    const id = typeof body?.id === "string" ? body.id.trim() : "";
    if (!id) return jsonError("ID rancangan tidak valid.", 400);
    const deleted = await prisma.businessToolWorkspace.deleteMany({
      where: { id, userId: access.user.id, toolKey: TOOL_KEY },
    });
    if (!deleted.count) return jsonError("Rancangan tidak ditemukan.", 404);
    return NextResponse.json({ success: true, message: "Rancangan berhasil dihapus." });
  } catch (error) {
    console.error("Gagal menghapus BMC:", error);
    return jsonError("Rancangan gagal dihapus.", 500);
  }
}
