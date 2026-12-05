import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { processBusinessToolAnalysisJob } from "@/modules/ai-ide-generator/server/analysis-jobs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

function authorized(request: NextRequest) {
  const expected = process.env.AI_ANALYSIS_WORKER_SECRET || "";
  const supplied = request.headers.get("x-ai-worker-secret") ||
    request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") || "";
  if (!expected || !supplied) return false;
  const left = Buffer.from(expected);
  const right = Buffer.from(supplied);
  return left.length === right.length && timingSafeEqual(left, right);
}

export async function POST(request: NextRequest) {
  if (!authorized(request)) {
    return NextResponse.json({ success: false, message: "Unauthorized." }, { status: 401 });
  }
  try {
    const result = await processBusinessToolAnalysisJob();
    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    console.error("AI analysis worker error:", error);
    return NextResponse.json({ success: false, message: "Worker gagal memproses pekerjaan." }, { status: 500 });
  }
}
