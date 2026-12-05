import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { prisma } from "@/modules/database/server/prisma";
import { SESSION_COOKIE, verifySessionToken } from "@/modules/authentication/server/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function authorized(request: NextRequest) {
  const session = verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value);
  if (!session) return false;
  const user = await prisma.user.findUnique({ where: { id: session.userId }, select: { role: true, adminPosition: true } });
  return user?.role === "ADMIN" && user.adminPosition === "SUPER_ADMIN";
}
function parseArticle(body: Record<string, unknown>) {
  const category = typeof body.category === "string" ? body.category.trim().slice(0, 80) : "";
  const question = typeof body.question === "string" ? body.question.trim().slice(0, 500) : "";
  const answer = typeof body.answer === "string" ? body.answer.trim().slice(0, 5000) : "";
  const keywords = Array.isArray(body.keywords) ? body.keywords.filter((item): item is string => typeof item === "string").map((item) => item.trim().slice(0, 80)).filter(Boolean).slice(0, 20) : [];
  const sortOrder = typeof body.sortOrder === "number" && Number.isInteger(body.sortOrder) ? body.sortOrder : 0;
  if (!category || question.length < 5 || answer.length < 10) throw new Error("Kategori, pertanyaan, dan jawaban wajib diisi dengan lengkap.");
  return { category, question, answer, keywords, sortOrder, isPublished: body.isPublished !== false };
}

export async function GET(request: NextRequest) {
  if (!await authorized(request)) return NextResponse.json({ success: false, message: "Akses khusus Super Admin." }, { status: 403 });
  try {
    const articles = await prisma.supportKnowledgeArticle.findMany({ orderBy: [{ sortOrder: "asc" }, { updatedAt: "desc" }] });
    return NextResponse.json({ success: true, articles });
  } catch (error) {
    console.error("Gagal memuat basis pengetahuan chatbot:", error);
    return NextResponse.json({
      success: false,
      code: "SUPPORT_DATABASE_NOT_READY",
      message: "Basis pengetahuan belum dapat dimuat. Tabel chatbot di database belum tersedia atau koneksi database sedang bermasalah.",
    }, { status: 503 });
  }
}
export async function POST(request: NextRequest) {
  if (!await authorized(request)) return NextResponse.json({ success: false, message: "Akses khusus Super Admin." }, { status: 403 });
  try {
    const body = await request.json() as Record<string, unknown>;
    const article = await prisma.supportKnowledgeArticle.create({ data: { id: randomUUID(), ...parseArticle(body) } });
    return NextResponse.json({ success: true, article, message: "Artikel bantuan berhasil ditambahkan." }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ success: false, message: error instanceof Error ? error.message : "Artikel bantuan gagal disimpan." }, { status: 400 });
  }
}
export async function PUT(request: NextRequest) {
  if (!await authorized(request)) return NextResponse.json({ success: false, message: "Akses khusus Super Admin." }, { status: 403 });
  try {
    const body = await request.json() as Record<string, unknown>;
    const id = typeof body.id === "string" ? body.id : "";
    if (!id) return NextResponse.json({ success: false, message: "ID artikel tidak valid." }, { status: 400 });
    const article = await prisma.supportKnowledgeArticle.update({ where: { id }, data: parseArticle(body) });
    return NextResponse.json({ success: true, article, message: "Artikel bantuan berhasil diperbarui." });
  } catch (error) {
    return NextResponse.json({ success: false, message: error instanceof Error ? error.message : "Artikel bantuan gagal diperbarui." }, { status: 400 });
  }
}
export async function DELETE(request: NextRequest) {
  if (!await authorized(request)) return NextResponse.json({ success: false, message: "Akses khusus Super Admin." }, { status: 403 });
  const id = request.nextUrl.searchParams.get("id") || "";
  if (!id) return NextResponse.json({ success: false, message: "ID artikel tidak valid." }, { status: 400 });
  await prisma.supportKnowledgeArticle.delete({ where: { id } });
  return NextResponse.json({ success: true, message: "Artikel bantuan dihapus." });
}
