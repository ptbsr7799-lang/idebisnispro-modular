import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/modules/database/server/prisma";
import { SESSION_COOKIE, verifySessionToken } from "@/modules/authentication/server/auth";
import { processBusinessToolAnalysisJob } from "@/modules/ai-ide-generator/server/analysis-jobs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

const TOOL_KEY = "tools-bisnis-bmc-validasi";

async function getMember(request: NextRequest) {
  const session = verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value);
  if (!session) return { error: NextResponse.json({ success: false, message: "Silakan login terlebih dahulu." }, { status: 401 }) };
  const user = await prisma.user.findUnique({
    where: { id: session.userId }, select: { id: true, role: true },
  });
  if (!user || user.role !== "USER") return { error: NextResponse.json({ success: false, message: "Akun anggota tidak ditemukan." }, { status: 401 }) };
  // AI Ide Generator memakai sakelar layanan global AISettings.isEnabled,
  // sehingga tidak bergantung pada hak akses Tools Bisnis per anggota.
  return { user };
}

async function serializeJob(job: { id: string; status: string; currentStage: number; nextRunAt: Date; lockedUntil: Date | null; lastError: string | null; workspaceId: string | null; finalResult: unknown; createdAt: Date; updatedAt: Date } | null) {
  if (!job) return null;
  const workspace = job.workspaceId
    ? await prisma.businessToolWorkspace.findFirst({
        where: { id: job.workspaceId },
        select: { id: true, title: true, resultData: true, updatedAt: true },
      })
    : null;
  return {
    id: job.id, status: job.status, currentStage: job.currentStage,
    nextRunAt: job.nextRunAt, lockedUntil: job.lockedUntil, lastError: job.lastError,
    createdAt: job.createdAt, updatedAt: job.updatedAt,
    data: workspace,
  };
}

export async function GET(request: NextRequest) {
  try {
    const access = await getMember(request);
    if ("error" in access) return access.error;
    const id = request.nextUrl.searchParams.get("id");
    const where = id
      ? { id, userId: access.user.id, toolKey: TOOL_KEY }
      : { userId: access.user.id, toolKey: TOOL_KEY, status: { in: ["QUEUED", "PROCESSING", "RETRY", "REFUND_PENDING"] } };
    const job = await prisma.businessToolAnalysisJob.findFirst({
      where, orderBy: { createdAt: "desc" },
      select: { id: true, status: true, currentStage: true, nextRunAt: true, lockedUntil: true, lastError: true, workspaceId: true, finalResult: true, createdAt: true, updatedAt: true },
    });
    if (id && !job) return NextResponse.json({ success: false, message: "Pekerjaan analisis tidak ditemukan." }, { status: 404 });
    return NextResponse.json({ success: true, job: await serializeJob(job) });
  } catch (error) {
    console.error("Gagal membaca status AI analysis job:", error);
    return NextResponse.json({ success: false, message: "Status analisis gagal dimuat." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const access = await getMember(request);
    if ("error" in access) return access.error;
    const body = await request.json().catch(() => null);
    const id = typeof body?.id === "string" ? body.id.trim() : "";
    if (!id) return NextResponse.json({ success: false, message: "ID pekerjaan tidak valid." }, { status: 400 });
    const owned = await prisma.businessToolAnalysisJob.findFirst({
      where: { id, userId: access.user.id, toolKey: TOOL_KEY },
      select: { id: true, status: true },
    });
    if (!owned) return NextResponse.json({ success: false, message: "Pekerjaan analisis tidak ditemukan." }, { status: 404 });

    // Jalankan hanya satu tahap per permintaan agar proses tidak melewati batas durasi server.
    const result = await processBusinessToolAnalysisJob(id);

    const job = await prisma.businessToolAnalysisJob.findFirst({
      where: { id, userId: access.user.id },
      select: { id: true, status: true, currentStage: true, nextRunAt: true, lockedUntil: true, lastError: true, workspaceId: true, finalResult: true, createdAt: true, updatedAt: true },
    });
    return NextResponse.json({
      success: true, processed: result?.processed ?? false,
      job: await serializeJob(job),
      message: job?.status === "COMPLETED" ? "Analisis selesai." :
        job?.status === "FAILED" ? "Analisis gagal. Poin telah dikembalikan." :
        job?.status === "RETRY" ? "Penyedia AI sedang sibuk. Analisis akan dicoba kembali." :
        "Analisis sedang diproses.",
    });
  } catch (error) {
    console.error("Gagal memproses AI analysis job:", error);
    return NextResponse.json({ success: false, message: "Analisis gagal diproses." }, { status: 500 });
  }
}
