
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/modules/database/server/prisma";
import { SESSION_COOKIE, verifySessionToken } from "@/modules/authentication/server/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

async function authorizeAdmin(request: NextRequest) {
  const session = verifySessionToken(
    request.cookies.get(SESSION_COOKIE)?.value,
  );

  if (!session) {
    return NextResponse.json(
      { success: false, message: "Silakan login terlebih dahulu." },
      { status: 401 },
    );
  }

  const admin = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { role: true },
  });

  if (!admin || admin.role !== "ADMIN") {
    return NextResponse.json(
      { success: false, message: "Akses khusus admin." },
      { status: 403 },
    );
  }

  return null;
}

export async function PATCH(request: NextRequest, context: Context) {
  try {
    const denied = await authorizeAdmin(request);
    if (denied) return denied;

    const { id } = await context.params;
    const body: unknown = await request.json().catch(() => null);

    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { success: false, message: "Data permintaan tidak valid." },
        { status: 400 },
      );
    }

    const input = body as Record<string, unknown>;
    const data: {
      word?: string;
      category?: string;
      isActive?: boolean;
    } = {};

    if ("word" in input) {
      if (typeof input.word !== "string") {
        return NextResponse.json(
          { success: false, message: "Kata filter tidak valid." },
          { status: 400 },
        );
      }

      const word = input.word
        .normalize("NFKC")
        .replace(/\s+/g, " ")
        .trim();

      if (word.length < 2 || word.length > 100) {
        return NextResponse.json(
          { success: false, message: "Kata/frasa harus 2–100 karakter." },
          { status: 400 },
        );
      }

      data.word = word;
    }

    if ("category" in input) {
      if (typeof input.category !== "string") {
        return NextResponse.json(
          { success: false, message: "Kategori tidak valid." },
          { status: 400 },
        );
      }

      data.category = input.category.trim().slice(0, 50) || "GENERAL";
    }

    if ("isActive" in input) {
      if (typeof input.isActive !== "boolean") {
        return NextResponse.json(
          { success: false, message: "Status aktif tidak valid." },
          { status: 400 },
        );
      }

      data.isActive = input.isActive;
    }

    if (Object.keys(data).length === 0) {
      return NextResponse.json(
        { success: false, message: "Tidak ada perubahan yang dikirim." },
        { status: 400 },
      );
    }

    const updated = await prisma.contentFilterWord.update({
      where: { id },
      data,
    });

    return NextResponse.json({
      success: true,
      message: "Kata filter berhasil diperbarui.",
      data: updated,
    });
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2002"
    ) {
      return NextResponse.json(
        { success: false, message: "Kata/frasa tersebut sudah terdaftar." },
        { status: 409 },
      );
    }

    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2025"
    ) {
      return NextResponse.json(
        { success: false, message: "Kata filter tidak ditemukan." },
        { status: 404 },
      );
    }

    console.error("PATCH content filter word:", error);
    return NextResponse.json(
      { success: false, message: "Gagal memperbarui kata filter." },
      { status: 500 },
    );
  }
}

export async function DELETE(request: NextRequest, context: Context) {
  try {
    const denied = await authorizeAdmin(request);
    if (denied) return denied;

    const { id } = await context.params;

    await prisma.contentFilterWord.delete({ where: { id } });

    return NextResponse.json({
      success: true,
      message: "Kata filter berhasil dihapus.",
    });
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2025"
    ) {
      return NextResponse.json(
        { success: false, message: "Kata filter tidak ditemukan." },
        { status: 404 },
      );
    }

    console.error("DELETE content filter word:", error);
    return NextResponse.json(
      { success: false, message: "Gagal menghapus kata filter." },
      { status: 500 },
    );
  }
}
