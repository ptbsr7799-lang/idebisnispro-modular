import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { prisma } from "@/modules/database/server/prisma";
import { SESSION_COOKIE, verifySessionToken } from "@/modules/authentication/server/auth";
import { supabaseAdmin } from "@/modules/database/server/supabase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const BUCKET = "marketing-kit";
const TYPES = ["BANNER","EBOOK_MOCKUP","QUOTE_POSTER","SHORT_VIDEO","INSTAGRAM_CAPTION","X_THREAD","WHATSAPP_BROADCAST","REVIEW_SCRIPT","LEAD_MAGNET"] as const;
const IMAGE_TYPES = ["image/png","image/jpeg","image/webp"];
const MAX_BANNER_SIZE = 10 * 1024 * 1024;

async function requireAdmin(request: NextRequest) {
  const session = verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value);
  if (!session) return null;
  const user = await prisma.user.findUnique({ where: { id: session.userId }, select: { role: true } });
  return user?.role === "ADMIN" ? session.userId : null;
}

function validYouTubeUrl(value: string) {
  try {
    const url = new URL(value);
    return ["youtube.com","www.youtube.com","m.youtube.com","youtu.be","www.youtube-nocookie.com"].includes(url.hostname.toLowerCase())
      && (url.hostname.includes("youtu.be") ? url.pathname.length > 1 : (url.pathname === "/watch" ? Boolean(url.searchParams.get("v")) : /^\/(embed|shorts)\/[^/]+/.test(url.pathname)));
  } catch { return false; }
}

export async function GET(request: NextRequest) {
  const adminId = await requireAdmin(request);
  if (!adminId) return NextResponse.json({ success: false, message: "Akses khusus admin." }, { status: 403 });
  const assets = await prisma.marketingAsset.findMany({ orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }] });
  return NextResponse.json({ success: true, data: assets });
}

export async function POST(request: NextRequest) {
  const adminId = await requireAdmin(request);
  if (!adminId) return NextResponse.json({ success: false, message: "Akses khusus admin." }, { status: 403 });
  try {
    const form = await request.formData();
    const title = String(form.get("title") || "").trim();
    const description = String(form.get("description") || "").trim();
    const type = String(form.get("type") || "");
    const content = String(form.get("content") || "").trim();
    const published = form.get("isPublished") === "true";
    const sortOrder = Number(form.get("sortOrder") || 0);
    if (!title || title.length > 180) return NextResponse.json({ success: false, message: "Judul wajib diisi (maksimal 180 karakter)." }, { status: 400 });
    if (!TYPES.includes(type as typeof TYPES[number])) return NextResponse.json({ success: false, message: "Jenis materi tidak valid." }, { status: 400 });

    let fileUrl: string | null = null;
    if (type === "SHORT_VIDEO") {
      const videoUrl = String(form.get("videoUrl") || "").trim();
      if (!validYouTubeUrl(videoUrl)) return NextResponse.json({ success: false, message: "Masukkan URL video YouTube yang valid." }, { status: 400 });
      fileUrl = videoUrl;
    } else if (type === "BANNER") {
      const file = form.get("file");
      if (!(file instanceof File) || file.size === 0) return NextResponse.json({ success: false, message: "Pilih file banner terlebih dahulu." }, { status: 400 });
      if (file.size > MAX_BANNER_SIZE) return NextResponse.json({ success: false, message: "Ukuran banner maksimal 10 MB." }, { status: 400 });
      if (!IMAGE_TYPES.includes(file.type)) return NextResponse.json({ success: false, message: "Banner harus berupa JPG, PNG, atau WEBP." }, { status: 400 });
      const { data: buckets } = await supabaseAdmin.storage.listBuckets();
      if (!buckets?.some((bucket) => bucket.name === BUCKET)) {
        const { error: bucketError } = await supabaseAdmin.storage.createBucket(BUCKET, { public: true, fileSizeLimit: "10MB", allowedMimeTypes: IMAGE_TYPES });
        if (bucketError && !bucketError.message.toLowerCase().includes("already")) throw bucketError;
      }
      const ext = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
      const path = `banners/${randomUUID()}.${ext}`;
      const { error: uploadError } = await supabaseAdmin.storage.from(BUCKET).upload(path, Buffer.from(await file.arrayBuffer()), { contentType: file.type, upsert: false });
      if (uploadError) throw uploadError;
      fileUrl = supabaseAdmin.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
    } else if (content.length > 50000) {
      return NextResponse.json({ success: false, message: "Isi materi maksimal 50.000 karakter." }, { status: 400 });
    } else if (!content) {
      return NextResponse.json({ success: false, message: "Isi teks materi wajib disertakan." }, { status: 400 });
    }

    const asset = await prisma.marketingAsset.create({ data: { id: randomUUID(), title, description: description || null, type: type as typeof TYPES[number], content: content || null, fileUrl, isPublished: published, sortOrder: Number.isFinite(sortOrder) ? Math.trunc(sortOrder) : 0 } });
    return NextResponse.json({ success: true, data: asset });
  } catch (error) {
    console.error("Marketing Kit create error:", error);
    return NextResponse.json({ success: false, message: "Gagal menyimpan aset Marketing Kit." }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  const adminId = await requireAdmin(request);
  if (!adminId) return NextResponse.json({ success: false, message: "Akses khusus admin." }, { status: 403 });
  try {
    const body = await request.json();
    if (typeof body.id !== "string" || !body.id) return NextResponse.json({ success: false, message: "ID aset tidak valid." }, { status: 400 });
    const data: Record<string, unknown> = {};
    if (typeof body.title === "string") {
      const title = body.title.trim();
      if (!title || title.length > 180) return NextResponse.json({ success: false, message: "Judul maksimal 180 karakter dan wajib diisi." }, { status: 400 });
      data.title = title;
    }
    if (typeof body.description === "string") data.description = body.description.trim().slice(0, 1000) || null;
    if (typeof body.content === "string") {
      if (body.content.length > 50000) return NextResponse.json({ success: false, message: "Isi materi maksimal 50.000 karakter." }, { status: 400 });
      data.content = body.content.trim() || null;
    }
    if (typeof body.fileUrl === "string") {
      if (!validYouTubeUrl(body.fileUrl.trim())) return NextResponse.json({ success: false, message: "Masukkan URL video YouTube yang valid." }, { status: 400 });
      data.fileUrl = body.fileUrl.trim();
    }
    if (typeof body.isPublished === "boolean") data.isPublished = body.isPublished;
    if (typeof body.sortOrder === "number" && Number.isFinite(body.sortOrder)) data.sortOrder = Math.trunc(body.sortOrder);
    const asset = await prisma.marketingAsset.update({ where: { id: body.id }, data });
    return NextResponse.json({ success: true, data: asset });
  } catch (error) {
    console.error("Marketing Kit update error:", error);
    return NextResponse.json({ success: false, message: "Gagal memperbarui aset." }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  const adminId = await requireAdmin(request);
  if (!adminId) return NextResponse.json({ success: false, message: "Akses khusus admin." }, { status: 403 });
  try {
    const { id } = await request.json();
    if (typeof id !== "string" || !id) return NextResponse.json({ success: false, message: "ID aset tidak valid." }, { status: 400 });
    await prisma.marketingAsset.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Marketing Kit delete error:", error);
    return NextResponse.json({ success: false, message: "Gagal menghapus aset." }, { status: 500 });
  }
}
