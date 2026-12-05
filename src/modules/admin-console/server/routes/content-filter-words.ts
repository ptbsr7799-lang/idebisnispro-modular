
import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/modules/database/server/prisma";
import { SESSION_COOKIE, verifySessionToken } from "@/modules/authentication/server/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function authorizeAdmin(request: NextRequest) {
  const session = verifySessionToken(
    request.cookies.get(SESSION_COOKIE)?.value,
  );

  if (!session) {
    return {
      error: NextResponse.json(
        { success: false, message: "Silakan login terlebih dahulu." },
        { status: 401 },
      ),
    };
  }

  const admin = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { id: true, role: true },
  });

  if (!admin || admin.role !== "ADMIN") {
    return {
      error: NextResponse.json(
        { success: false, message: "Akses khusus admin." },
        { status: 403 },
      ),
    };
  }

  return { admin };
}

export async function GET(request: NextRequest) {
  try {
    const auth = await authorizeAdmin(request);
    if ("error" in auth) return auth.error;

    const data = await prisma.contentFilterWord.findMany({
      orderBy: [{ isActive: "desc" }, { word: "asc" }],
    });

    return NextResponse.json({ success: true, data });
  } catch (error) {
    console.error("GET content filter words:", error);
    return NextResponse.json(
      { success: false, message: "Gagal memuat kata filter." },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await authorizeAdmin(request);
    if ("error" in auth) return auth.error;

    const body: unknown = await request.json().catch(() => null);

    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { success: false, message: "Data permintaan tidak valid." },
        { status: 400 },
      );
    }

    const input = body as Record<string, unknown>;
    const word = typeof input.word === "string"
      ? input.word.normalize("NFKC").replace(/\s+/g, " ").trim()
      : "";
    const category = typeof input.category === "string"
      ? input.category.trim().slice(0, 50)
      : "GENERAL";
    const isActive = typeof input.isActive === "boolean"
      ? input.isActive
      : true;

    if (word.length < 2 || word.length > 100) {
      return NextResponse.json(
        { success: false, message: "Kata/frasa harus 2–100 karakter." },
        { status: 400 },
      );
    }

    const created = await prisma.contentFilterWord.create({
      data: {
        id: randomUUID(),
        word,
        category: category || "GENERAL",
        isActive,
      },
    });

    return NextResponse.json(
      { success: true, message: "Kata filter berhasil ditambahkan.", data: created },
      { status: 201 },
    );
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

    console.error("POST content filter word:", error);
    return NextResponse.json(
      { success: false, message: "Gagal menambahkan kata filter." },
      { status: 500 },
    );
  }
}
