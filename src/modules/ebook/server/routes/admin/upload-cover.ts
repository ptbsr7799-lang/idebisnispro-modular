import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/modules/database/server/prisma";
import { SESSION_COOKIE, verifySessionToken } from "@/modules/authentication/server/auth";
import { supabaseAdmin, IMAGES_BUCKET } from "@/modules/database/server/supabase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_FILE_SIZE = 5 * 1024 * 1024;

async function getAdmin(request: NextRequest) {
  const session = verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value);
  if (!session) {
    return { response: NextResponse.json({ success: false, message: "Silakan login terlebih dahulu." }, { status: 401 }) };
  }

  const admin = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { id: true, role: true },
  });

  if (!admin || admin.role !== "ADMIN") {
    return { response: NextResponse.json({ success: false, message: "Akses khusus admin." }, { status: 403 }) };
  }

  return { admin };
}

export async function POST(request: NextRequest) {
  try {
    const access = await getAdmin(request);
    if ("response" in access) return access.response;

    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json({ success: false, message: "Pilih file gambar SVG terlebih dahulu." }, { status: 400 });
    }

    if (!file.name.toLowerCase().endsWith(".svg")) {
      return NextResponse.json({ success: false, message: "Format gambar sampul harus SVG." }, { status: 400 });
    }

    if (file.size === 0 || file.size > MAX_FILE_SIZE) {
      return NextResponse.json({ success: false, message: "Ukuran file SVG harus lebih dari 0 dan maksimal 5 MB." }, { status: 400 });
    }

    const source = await file.text();
    const normalized = source.replace(/^\uFEFF/, "").trim();

    if (!/<svg(?:\s|>)/i.test(normalized) || !/<\/svg\s*>/i.test(normalized)) {
      return NextResponse.json({ success: false, message: "Isi file bukan dokumen SVG yang valid." }, { status: 400 });
    }

    // Tolak konten aktif/eksternal agar SVG tidak menjadi jalur penyisipan skrip.
    const unsafeSvg = /<\s*(script|foreignObject|iframe|object|embed|audio|video)\b|\bon[a-z]+\s*=|javascript\s*:|data\s*:\s*text\/html|<!ENTITY|<!DOCTYPE|@import|url\s*\(\s*['"]?https?:|(?:href|xlink:href)\s*=\s*['"]\s*(?:https?:|\/\/|javascript:|data:)/i;
    if (unsafeSvg.test(normalized)) {
      return NextResponse.json({ success: false, message: "SVG mengandung elemen atau referensi aktif yang tidak diizinkan." }, { status: 400 });
    }

    const filePath = `ebooks/${crypto.randomUUID()}.svg`;
    const { error: uploadError } = await supabaseAdmin.storage
      .from(IMAGES_BUCKET)
      .upload(filePath, Buffer.from(normalized, "utf8"), {
        contentType: "image/svg+xml",
        cacheControl: "31536000",
        upsert: false,
      });

    if (uploadError) {
      console.error("Upload sampul SVG ke Supabase gagal:", uploadError);
      return NextResponse.json({ success: false, message: "Upload gagal. Pastikan bucket images tersedia dan dapat menerima file gambar." }, { status: 500 });
    }

    const { data } = supabaseAdmin.storage.from(IMAGES_BUCKET).getPublicUrl(filePath);

    return NextResponse.json({
      success: true,
      message: "Gambar sampul berhasil diunggah.",
      data: { coverUrl: data.publicUrl, path: filePath, fileName: file.name, size: file.size },
    }, { status: 201 });
  } catch (error) {
    console.error("Kesalahan API upload sampul SVG:", error);
    return NextResponse.json({ success: false, message: "Terjadi kesalahan saat mengunggah gambar sampul." }, { status: 500 });
  }
}
