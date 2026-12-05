
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/modules/database/server/prisma";
import { SESSION_COOKIE, verifySessionToken } from "@/modules/authentication/server/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function getAuthenticatedUserId(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const session = verifySessionToken(token);

  return session?.userId ?? null;
}

export async function GET(request: NextRequest) {
  try {
    const userId = await getAuthenticatedUserId(request);

    if (!userId) {
      return NextResponse.json(
        { success: false, message: "Silakan login terlebih dahulu." },
        { status: 401 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        address: true,
        bankName: true,
        bankAccountNumber: true,
        bankAccountName: true,
      },
    });

    if (!user) {
      return NextResponse.json(
        { success: false, message: "Data member tidak ditemukan." },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, user });
  } catch (error) {
    console.error("Gagal mengambil pengaturan member:", error);

    return NextResponse.json(
      { success: false, message: "Gagal mengambil data profil." },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    const userId = await getAuthenticatedUserId(request);

    if (!userId) {
      return NextResponse.json(
        { success: false, message: "Silakan login terlebih dahulu." },
        { status: 401 }
      );
    }

    const body = await request.json();

    const name =
      typeof body.name === "string" ? body.name.trim() : "";
    const phone =
      typeof body.phone === "string" ? body.phone.trim() : "";
    const address =
      typeof body.address === "string" ? body.address.trim() : "";
    const bankName =
      typeof body.bankName === "string" ? body.bankName.trim() : "";
    const bankAccountNumber =
      typeof body.bankAccountNumber === "string"
        ? body.bankAccountNumber.trim()
        : "";
    const bankAccountName =
      typeof body.bankAccountName === "string"
        ? body.bankAccountName.trim()
        : "";

    if (!name) {
      return NextResponse.json(
        { success: false, message: "Nama lengkap wajib diisi." },
        { status: 400 }
      );
    }

    if (name.length > 120 || phone.length > 30 ||
        address.length > 1000 || bankName.length > 100 ||
        bankAccountNumber.length > 50 ||
        bankAccountName.length > 120) {
      return NextResponse.json(
        { success: false, message: "Ada data yang melebihi batas panjang." },
        { status: 400 }
      );
    }

    const user = await prisma.user.update({
      where: { id: userId },
      data: {
        name,
        phone: phone || null,
        address: address || null,
        bankName: bankName || null,
        bankAccountNumber: bankAccountNumber || null,
        bankAccountName: bankAccountName || null,
      },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        address: true,
        bankName: true,
        bankAccountNumber: true,
        bankAccountName: true,
      },
    });

    return NextResponse.json({
      success: true,
      message: "Pengaturan profil berhasil disimpan.",
      user,
    });
  } catch (error) {
    console.error("Gagal menyimpan pengaturan member:", error);

    return NextResponse.json(
      { success: false, message: "Gagal menyimpan data profil." },
      { status: 500 }
    );
  }
}
