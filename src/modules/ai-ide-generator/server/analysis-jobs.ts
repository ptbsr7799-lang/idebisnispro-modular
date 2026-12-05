import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/modules/database/server/prisma";
import { decryptProviderApiKey } from "@/modules/ai-provider/server/credentials";
import { AIProviderError, generateProviderJson } from "@/modules/ai-provider/server/client";

const TOOL_KEY = "tools-bisnis-bmc-validasi";
const MAX_STAGE_ATTEMPTS = 8;
const LOCK_MS = 3 * 60 * 1000;

type Job = {
  id: string; userId: string; title: string; inputData: Prisma.JsonValue;
  currentStage: number; status: string; stage1Result: Prisma.JsonValue | null;
  stage2Result: Prisma.JsonValue | null; stage3Result: Prisma.JsonValue | null;
  stage4Result: Prisma.JsonValue | null; stageModels: Prisma.JsonValue; finalResult: Prisma.JsonValue | null;
  pointReferenceId: string; pointsCost: number; freePointsDebited: number;
  purchasedPointsDebited: number; attemptCount: number; workspaceId: string | null;
};

class GeminiJobError extends Error {
  status: number;
  retryAfterMs: number;
  constructor(message: string, status: number, retryAfterMs = 0) {
    super(message); this.name = "GeminiJobError"; this.status = status; this.retryAfterMs = retryAfterMs;
  }
}

function modelName(configured?: string | null) {
  const value = configured?.trim();
  return !value || value === "gemini-2.5-flash" ? "gemini-3.8-flash" : value;
}

function buildPrompt(job: Job, stage: number): string {
  const input = job.inputData as { title?: string; description?: string };
  const common = [
    "Anda adalah konsultan strategi bisnis dan mentor kewirausahaan untuk calon pengusaha di Indonesia.",
    "Susun laporan buku kerja berjudul: Dari Ide ke Kerajaan Bisnis: Peta Jalan Membangun dan Mengukur Potensi Bisnis Lewat 7 Tangga Pertumbuhan.",
    "Gunakan bahasa Indonesia yang jelas, hangat, mudah dipahami pemula, dan nyaman dibaca seperti buku panduan. Hindari jargon tanpa penjelasan, pengulangan, dan jawaban generik.",
    "Analisis harus spesifik terhadap ide pengguna. Jangan mengarang fakta pasar, data kompetitor, hasil survei, biaya aktual, atau bukti penjualan. Bedakan fakta, inferensi, dan asumsi. Semua angka simulasi wajib diberi label ASUMSI/SIMULASI.",
    "Untuk setiap bab tangga bisnis, sertakan teori singkat, analisis penerapan pada ide pengguna, 3-5 pertanyaan refleksi/validasi yang dijawab sesuai konteks, rekomendasi tindakan, dan studi kasus hipotetis berlabel CONTOH ILUSTRATIF (bukan data nyata).",
    "Jangan menyimpulkan bisnis pasti berhasil. Jika informasi belum cukup, sebutkan apa yang belum diketahui dan cara memeriksanya.",
    "Kembalikan hanya JSON valid tanpa markdown. JUDUL IDE: " + (input.title || job.title),
    "DESKRIPSI IDE DAN KONTEKS PENGGUNA: " + (input.description || ""),
  ];
  const prior = [
    "Hasil tahap 1: " + JSON.stringify(job.stage1Result || {}),
    "Hasil tahap 2: " + JSON.stringify(job.stage2Result || {}),
    "Hasil tahap 3: " + JSON.stringify(job.stage3Result || {}),
  ].join("\n");
  const instructions: Record<number, string> = {
    1: "TAHAP 1 DARI 4. Buat tiga bab berikut dan jangan membuat bab lain. Keluaran berupa objek JSON dengan key bab01, bab02, bab03.\n" +
      "bab01: Bagian 1: Fondasi — Meracik & Membedah Ide Awal. Judul: Anatomi Ide Bisnis yang Bernilai. Isi: tujuan bab; teoriSingkat membedakan ide kreatif dengan peluang bisnis; jelaskan formula Masalah + Solusi + Target Pasar + Model Pendapatan; analisisIde dengan masalahPelanggan, solusi, targetPasar, modelPendapatan, kecocokanKeempatUnsur; worksheetKanvasIdeSatuHalaman dengan masalah, solusi, targetPelanggan, nilaiPembeda, caraMenghasilkanPendapatan, asumsiTerbesar, eksperimenPertama; kesimpulanDanTindakan.\n" +
      "bab02: Bagian 2: Simulasi & Analisis 7 Tangga Bisnis. Tangga 1 — Creation (Penciptaan). Fokus: validasi produk/jasa dan menghasilkan uang pertama (cashflow awal). Isi teoriSingkat; analisisIde dengan versiMVP, modalMinimum, waktuMenujuPenjualanPertama, buktiValidasi; pertanyaanAnalisis (3-5 pertanyaan dan jawaban kontekstual); rekomendasiTindakan; studiKasusIlustratif; indikatorNaikTangga.\n" +
      "bab03: Bagian 2. Tangga 2 — Niche (Ceruk Pasar). Fokus: menemukan posisi unik agar tidak terjebak perang harga. Isi teoriSingkat; analisisIde dengan segmenPalingSpesifik, pelangganPalingBersediaMembayar, uniqueSellingProposition, alternatifKompetitor; pertanyaanAnalisis (3-5 beserta jawaban); rekomendasiTindakan; studiKasusIlustratif; indikatorNaikTangga.\n" +
      "Gunakan struktur setiap bab sebagai objek JSON yang rapi. Studi kasus harus hipotetis dan diberi label ilustrasi.",
    2: "TAHAP 2 DARI 4. Gunakan hasil sebelumnya agar konsisten. Buat tiga bab berikut, key bab04, bab05, bab06 saja.\n" +
      "bab04: Bagian 2. Tangga 3 — Leverage (Daya Ungkit). Fokus: melipatgandakan hasil tanpa melipatgandakan tenaga/waktu pemilik. Isi teoriSingkat; analisisIde dengan teknologiDanOtomatisasi, pemasaranDanDistribusi, kemitraan, modalAtauAset, dayaUngkitPalingRealistis; pertanyaanAnalisis 3-5 beserta jawaban; rekomendasiTindakan; studiKasusIlustratif; indikatorNaikTangga.\n" +
      "bab05: Bagian 2. Tangga 4 — Delegation (Pendelegasian). Fokus: transisi dari self-employed menjadi pemimpin tim. Isi teoriSingkat; analisisIde dengan pekerjaanTeknisPemilik, tugasPertamaUntukDidelegasikan, peranOrangYangDibutuhkan, risikoDelegasi; pertanyaanAnalisis 3-5 beserta jawaban; rekomendasiTindakan; studiKasusIlustratif; indikatorNaikTangga.\n" +
      "bab06: Bagian 2. Tangga 5 — Systemize (Sistematisasi). Fokus: operasi konsisten tanpa ketergantungan pada individu tertentu. Isi teoriSingkat; analisisIde dengan prosesInti, contohSOP, indikatorKPI, ketergantunganPadaPemilik, kontrolKualitas; pertanyaanAnalisis 3-5 beserta jawaban; rekomendasiTindakan; studiKasusIlustratif; indikatorNaikTangga.\n" +
      "Studi kasus hipotetis harus diberi label CONTOH ILUSTRATIF. Buat struktur objek JSON yang rapi.",
    3: "TAHAP 3 DARI 4. Gunakan hasil sebelumnya agar konsisten. Buat hanya key bab07 dan bab08.\n" +
      "bab07: Bagian 2. Tangga 6 — Culture (Budaya Perusahaan). Fokus: nilai, visi, ekosistem kerja yang membuat tim bergerak mandiri. Isi teoriSingkat; analisisIde dengan visiJangkaPanjang, nilaiInti, perilakuTim, menarikDanMempertahankanTalenta, menjagaBudayaSaatBertumbuh; pertanyaanAnalisis 3-5 beserta jawaban; rekomendasiTindakan; studiKasusIlustratif; indikatorNaikTangga.\n" +
      "bab08: Bagian 2. Tangga 7 — Entrepreneur (Kewirausahaan Lanjutan). Fokus: bisnis berjalan mandiri dan pemilik fokus pada ekspansi, investasi, franchising, akuisisi, atau IPO. Isi teoriSingkat; analisisIde dengan potensiEkspansiNasionalGlobal, waralabaAtauLisensi, investasiAtauAkuisisi, kesiapanAutopilot, lifestyleBusinessAtauSkalaBesar, prasyaratDanRisikoEkspansi; pertanyaanAnalisis 3-5 beserta jawaban; rekomendasiTindakan; studiKasusIlustratif; indikatorNaikTangga.\n" +
      "Jangan menyarankan IPO atau ekspansi besar hanya agar terdengar ambisius. Nilai secara realistis. Studi kasus hipotetis wajib berlabel CONTOH ILUSTRATIF.",
    4: "TAHAP 4 DARI 4. Sintesis seluruh hasil tahap sebelumnya. Buat hanya key bab09, bab10, bab11.\n" +
      "bab09: Bagian 3: Penilaian Akhir & Keputusan Kelayakan (The Verdict). Judul Matriks Skor Potensi Tangga Bisnis. Isi panduanSkor skala 1-5 (1 sangat lemah/belum terbukti, 2 lemah, 3 cukup/perlu validasi, 4 kuat dengan bukti awal, 5 sangat kuat didukung bukti nyata); matriksSkor wajib berisi tepat 7 objek, satu per tangga Creation, Niche, Leverage, Delegation, Systemize, Culture, Entrepreneur, masing-masing dengan tangga, namaTangga, skor berupa integer 1-5, alasan, buktiYangAda, buktiYangMasihKurang; totalSkor; bottleneckTerbesar; alasanBottleneck; prioritasPerbaikan.\n" +
      "bab10: Bagian 3. Judul Memetakan Batas Maksimal Tangga Bisnis Anda. Isi interpretasiLevel: level1Sampai2 cocok usaha sampingan/freelance yang bergantung pada tenaga pemilik; level3Sampai4 bisnis kecil-menengah menguntungkan tetapi masih butuh pengawasan harian; level5Sampai7 potensi korporasi/aset yang bisa diwariskan, diwaralabakan, atau dijual. Tambahkan levelMaksimalRealistis, alasanPenetapanLevel, syaratUntukNaikKeLevelBerikutnya, batasDanRisikoPertumbuhan, kecocokanDenganTujuanPemilik.\n" +
      "bab11: Bagian 3. Judul Keputusan Akhir — Layak Jalan, Pivot, atau Tinggalkan? Isi keputusan (pilih LAYAK JALAN/PIVOT/TINGGALKAN), dasarKeputusan, kecocokanPotensiDenganTujuanPemilik, syaratSebelumMengeluarkanModalBesar, rencanaAksi30Hari berisi empat periode Hari 1-7, 8-14, 15-21, 22-30 beserta fokus, tindakan, hasilYangDiharapkan; indikatorKeputusanSetelah30Hari; langkahPalingPentingBerikutnya.\n" +
      "Skor tiap tangga harus integer 1-5. Level maksimal bukan rata-rata skor: tentukan dari prasyarat dan bukti kematangan yang sudah terpenuhi, bukan potensi masa depan. Jika tujuan pribadi pemilik belum ada di input, jangan mengarang preferensi; tandai keputusan sementara dan tulis pertanyaan yang harus dijawab pemilik. Keluaran harus spesifik dan mudah dipahami."
  };
  return [...common, ...(stage > 1 ? [prior] : []), instructions[stage]].join("\n\n");
}

async function callAI(prompt: string): Promise<{ result: Record<string, unknown>; providerId: string; provider: string; model: string }> {
  const [settings, savedProviders] = await Promise.all([
    prisma.aISettings.findUnique({ where: { id: "default" } }),
    prisma.aIProviderConfig.findMany({ orderBy: [{ priority: "asc" }, { createdAt: "asc" }] }),
  ]);
  if (settings?.isEnabled === false) throw new AIProviderError("Generator AI sedang dinonaktifkan Admin.", 403);

  const now = new Date();
  const activeSaved = savedProviders.filter(item => item.isActive);
  const eligibleSaved = activeSaved.filter(item => !item.cooldownUntil || item.cooldownUntil <= now);
  const providers: Array<{
    id: string; name: string; provider: string; baseUrl: string | null;
    model: string; apiKey: string; dbId?: string; consecutiveFailures?: number;
  }> = [];

  for (const row of eligibleSaved) {
    try {
      providers.push({ id: row.id, dbId: row.id, name: row.name, provider: row.provider,
        baseUrl: row.baseUrl, model: row.model, apiKey: decryptProviderApiKey(row.encryptedApiKey),
        consecutiveFailures: row.consecutiveFailures });
    } catch (error) {
      console.error("Kredensial penyedia AI tidak dapat dibuka:", row.id, error);
      await prisma.aIProviderConfig.update({ where: { id: row.id }, data: {
        consecutiveFailures: { increment: 1 }, cooldownUntil: new Date(Date.now() + 30 * 60 * 1000),
        lastError: "Kredensial tidak dapat didekripsi.", lastFailureAt: new Date(),
      } }).catch(() => undefined);
    }
  }

  // Kunci Gemini lama tetap menjadi fallback kompatibilitas bila Admin belum menyimpan konfigurasi Gemini khusus.
  const hasSavedGemini = savedProviders.some(row => row.provider.toUpperCase() === "GEMINI");
  const legacyGeminiKey = process.env.GEMINI_API_KEY?.trim();
  if (legacyGeminiKey && !hasSavedGemini && (providers.length > 0 || savedProviders.length === 0)) {
    const legacyModels = [modelName(settings?.model), "gemini-3.5-flash-lite", "gemini-3.6-flash"];
    for (const model of [...new Set(legacyModels)]) {
      providers.push({ id: "legacy-gemini-env-" + model, name: "Gemini ENV · " + model,
        provider: "GEMINI", baseUrl: null, model, apiKey: legacyGeminiKey });
    }
  }

  if (!providers.length) {
    const cooldowns = activeSaved.map(row => row.cooldownUntil).filter((date): date is Date => Boolean(date && date > now));
    if (cooldowns.length) {
      const nextAvailable = Math.min(...cooldowns.map(date => date.getTime()));
      throw new AIProviderError("Semua penyedia AI aktif sedang dalam masa jeda setelah kegagalan. Sistem akan mencoba kembali otomatis.",
        503, Math.max(15_000, nextAvailable - Date.now()));
    }
    throw new AIProviderError("Belum ada penyedia AI aktif yang siap digunakan. Periksa konfigurasi Admin dan API Key server.", 503);
  }

  const failures: string[] = [];
  const coolingProviderDelays = activeSaved
    .map(row => row.cooldownUntil && row.cooldownUntil > now ? row.cooldownUntil.getTime() - now.getTime() : null)
    .filter((value): value is number => value !== null);
  let retryAfterMs = coolingProviderDelays.length ? Math.min(...coolingProviderDelays) : Number.POSITIVE_INFINITY;
  for (const provider of providers) {
    try {
      const result = await generateProviderJson(provider, prompt);
      if (provider.dbId) {
        await prisma.aIProviderConfig.update({ where: { id: provider.dbId }, data: {
          consecutiveFailures: 0, cooldownUntil: null, lastError: null, lastFailureAt: null,
        } }).catch(error => console.error("Gagal menghapus status cooldown provider:", provider.dbId, error));
      }
      return { result, providerId: provider.id, provider: provider.provider, model: provider.model };
    } catch (error) {
      const status = error instanceof AIProviderError ? error.status : 503;
      const delay = error instanceof AIProviderError ? error.retryAfterMs : 0;
      const failureCount = (provider.consecutiveFailures || 0) + 1;
      const cooldownMs = delay || (status === 429 ? 5 * 60 * 1000 :
        status >= 500 ? Math.min(15 * 60 * 1000, 60 * 1000 * failureCount) : 30 * 60 * 1000);
      retryAfterMs = Math.min(retryAfterMs, cooldownMs);
      const detail = (error instanceof Error ? error.message : String(error)).slice(0, 500);
      failures.push(provider.name + " (" + status + "): " + detail);
      if (provider.dbId) {
        await prisma.aIProviderConfig.update({ where: { id: provider.dbId }, data: {
          consecutiveFailures: { increment: 1 }, cooldownUntil: new Date(Date.now() + cooldownMs),
          lastError: detail, lastFailureAt: new Date(),
        } }).catch(updateError => console.error("Gagal menyimpan cooldown provider:", provider.dbId, updateError));
      }
      console.warn("Penyedia AI gagal, mencoba prioritas berikutnya:", provider.name, status);
    }
  }
  throw new AIProviderError("Semua penyedia AI gagal: " + failures.join(" | "), 503,
    (Number.isFinite(retryAfterMs) ? retryAfterMs : 5 * 60 * 1000));
}

async function refundFailedJob(jobId: string) {
  await prisma.$transaction(async tx => {
    const job = await tx.businessToolAnalysisJob.findUnique({ where: { id: jobId } });
    if (!job || job.refundedAt || !["FAILED", "REFUND_PENDING"].includes(job.status)) return;
    const claimed = await tx.businessToolAnalysisJob.updateMany({
      where: { id: jobId, refundedAt: null, status: { in: ["FAILED", "REFUND_PENDING"] } },
      data: { refundedAt: new Date() },
    });
    if (!claimed.count) return;
    const wallet = await tx.pointWallet.findUnique({ where: { userId: job.userId } });
    if (!wallet) throw new Error("Wallet tidak ditemukan saat pengembalian poin.");
    await tx.pointWallet.update({
      where: { id: wallet.id },
      data: {
        freeBalance: { increment: job.freePointsDebited },
        purchasedBalance: { increment: job.purchasedPointsDebited },
      },
    });
    if (job.freePointsDebited > 0) await tx.pointTransaction.create({
      data: { id: randomUUID(), userId: job.userId, walletId: wallet.id, type: "REFUND",
        bucket: "FREE", delta: job.freePointsDebited, referenceId: job.pointReferenceId,
        description: "Pengembalian poin: analisis AI bertahap gagal." },
    });
    if (job.purchasedPointsDebited > 0) await tx.pointTransaction.create({
      data: { id: randomUUID(), userId: job.userId, walletId: wallet.id, type: "REFUND",
        bucket: "PURCHASED", delta: job.purchasedPointsDebited, referenceId: job.pointReferenceId,
        description: "Pengembalian poin: analisis AI bertahap gagal." },
    });
    await tx.businessToolAnalysisJob.update({
      where: { id: jobId }, data: { status: "FAILED", lockedUntil: null, lastError: job.lastError },
    });
  });
}

async function claimJob(jobId?: string): Promise<Job | null> {
  const now = new Date();
  const candidate = await prisma.businessToolAnalysisJob.findFirst({
    where: {
      ...(jobId ? { id: jobId } : {}),
      status: { in: ["QUEUED", "PROCESSING", "RETRY", "REFUND_PENDING"] },
      nextRunAt: { lte: now },
      OR: [{ lockedUntil: null }, { lockedUntil: { lte: now } }],
    },
    orderBy: { createdAt: "asc" },
  });
  if (!candidate) return null;
  const claim = await prisma.businessToolAnalysisJob.updateMany({
    where: {
      id: candidate.id,
      status: { in: ["QUEUED", "PROCESSING", "RETRY", "REFUND_PENDING"] },
      nextRunAt: { lte: now },
      OR: [{ lockedUntil: null }, { lockedUntil: { lte: now } }],
    },
    data: { status: candidate.status === "REFUND_PENDING" ? "REFUND_PENDING" : "PROCESSING", lockedUntil: new Date(now.getTime() + LOCK_MS), attemptCount: { increment: 1 } },
  });
  if (!claim.count) return null;
  return await prisma.businessToolAnalysisJob.findUnique({ where: { id: candidate.id } }) as Job | null;
}

export async function processBusinessToolAnalysisJob(jobId?: string) {
  const job = await claimJob(jobId);
  if (!job) {
    if (jobId) {
      const current = await prisma.businessToolAnalysisJob.findUnique({ where: { id: jobId } });
      return { processed: false, job: current };
    }
    return { processed: false, job: null };
  }
  try {
    if (job.status === "REFUND_PENDING") {
      await refundFailedJob(job.id);
      const refunded = await prisma.businessToolAnalysisJob.findUnique({ where: { id: job.id } });
      return { processed: true, status: refunded?.refundedAt ? "FAILED" : "REFUND_PENDING", job: refunded };
    }
    if (job.currentStage >= 1 && job.currentStage <= 4) {
      const aiResponse = await callAI(buildPrompt(job, job.currentStage));
      const stageResult = aiResponse.result;
      const expectedByStage: Record<number, string[]> = {
        1: ["bab01", "bab02", "bab03"],
        2: ["bab04", "bab05", "bab06"],
        3: ["bab07", "bab08"],
        4: ["bab09", "bab10", "bab11"],
      };
      const expected = expectedByStage[job.currentStage] || [];
      const missing = expected.filter(key => !(key in stageResult) ||
        (key === "riskMitigation" ? !Array.isArray(stageResult[key]) :
          !stageResult[key] || typeof stageResult[key] !== "object" || Array.isArray(stageResult[key])));
      if (missing.length) throw new GeminiJobError("Hasil tahap " + job.currentStage + " belum lengkap: " + missing.join(", "), 502);
      const field = ("stage" + job.currentStage + "Result") as "stage1Result" | "stage2Result" | "stage3Result" | "stage4Result";
      await prisma.businessToolAnalysisJob.update({
        where: { id: job.id },
        data: {
          [field]: stageResult as Prisma.InputJsonValue,
          stageModels: { ...((job.stageModels && typeof job.stageModels === "object" && !Array.isArray(job.stageModels)) ? job.stageModels as Record<string, unknown> : {}), ["stage" + job.currentStage]: { providerId: aiResponse.providerId, provider: aiResponse.provider, model: aiResponse.model } } as Prisma.InputJsonValue,
          currentStage: job.currentStage + 1,
          status: "QUEUED",
          attemptCount: 0,
          lockedUntil: null,
          nextRunAt: new Date(),
          lastError: null,
        },
      });
      return { processed: true, stage: job.currentStage, status: "QUEUED" };
    }

    const sections = [
      job.stage1Result, job.stage2Result, job.stage3Result, job.stage4Result,
    ].map(value => value && typeof value === "object" && !Array.isArray(value)
      ? value as Record<string, unknown> : {});
    const finalResult = Object.assign({}, ...sections);
    const required = Array.from({ length: 11 }, (_, index) => "bab" + String(index + 1).padStart(2, "0"));
    if (required.some(key => !(key in finalResult) ||
      !finalResult[key] || typeof finalResult[key] !== "object" || Array.isArray(finalResult[key]))) {
      throw new GeminiJobError("Hasil belum lengkap. Seluruh 11 bab wajib tersedia.", 422);
    }
    const input = job.inputData as { title?: string; description?: string };
    const completed = await prisma.$transaction(async tx => {
      const current = await tx.businessToolAnalysisJob.findUnique({ where: { id: job.id } });
      if (!current || current.status === "COMPLETED") return current;
      const workspace = await tx.businessToolWorkspace.create({
        data: {
          id: randomUUID(), userId: job.userId, toolKey: TOOL_KEY, title: job.title,
          inputData: { title: input.title || job.title, description: input.description || "" },
          resultData: finalResult as Prisma.InputJsonValue,
        },
        select: { id: true, title: true, inputData: true, resultData: true, createdAt: true, updatedAt: true },
      });
      return await tx.businessToolAnalysisJob.update({
        where: { id: job.id },
        data: {
          status: "COMPLETED", finalResult: finalResult as Prisma.InputJsonValue,
          workspaceId: workspace.id, completedAt: new Date(), lockedUntil: null, lastError: null,
        },
      });
    });
    return { processed: true, status: "COMPLETED", job: completed };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const status = error instanceof GeminiJobError ? error.status : 503;
    const retryAfterMs = error instanceof GeminiJobError || error instanceof AIProviderError ? error.retryAfterMs : 0;
    const current = await prisma.businessToolAnalysisJob.findUnique({ where: { id: job.id } });
    const permanent = status === 422 || current!.attemptCount >= MAX_STAGE_ATTEMPTS;
    if (permanent) {
      await prisma.businessToolAnalysisJob.update({
        where: { id: job.id },
        data: { status: "REFUND_PENDING", lockedUntil: null, nextRunAt: new Date(), lastError: message.slice(0, 3000) },
      });
      try {
        await refundFailedJob(job.id);
        return { processed: true, status: "FAILED", error: message };
      } catch (refundError) {
        console.error("Pengembalian poin analisis AI akan dicoba ulang:", refundError);
        await prisma.businessToolAnalysisJob.update({
          where: { id: job.id },
          data: { status: "REFUND_PENDING", nextRunAt: new Date(Date.now() + 60_000),
            lastError: (message + " | Refund: " + (refundError instanceof Error ? refundError.message : String(refundError))).slice(0, 3000) },
        });
        return { processed: true, status: "REFUND_PENDING", error: "Pengembalian poin dijadwalkan untuk dicoba ulang." };
      }
    }
    const backoff = retryAfterMs || Math.min(30 * 60 * 1000, 30 * 1000 * (2 ** Math.max(0, current!.attemptCount - 1)));
    await prisma.businessToolAnalysisJob.update({
      where: { id: job.id },
      data: {
        status: "RETRY", lockedUntil: null,
        nextRunAt: new Date(Date.now() + backoff),
        lastError: message.slice(0, 3000),
      },
    });
    return { processed: true, status: "RETRY", nextRunAt: new Date(Date.now() + backoff).toISOString(), error: message };
  }
}
