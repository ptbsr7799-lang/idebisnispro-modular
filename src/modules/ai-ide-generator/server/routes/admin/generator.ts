import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/modules/database/server/prisma";
import { SESSION_COOKIE, verifySessionToken } from "@/modules/authentication/server/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function requireAdmin(request: NextRequest) {
  const session = verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value);
  if (!session) return null;
  const user = await prisma.user.findUnique({ where: { id: session.userId }, select: { id: true, role: true } });
  return user?.role === "ADMIN" ? user : null;
}

export async function GET(request: NextRequest) {
  const admin = await requireAdmin(request);
  if (!admin) return NextResponse.json({ success: false, message: "Akses khusus admin." }, { status: 403 });
  try {
    const settings = await prisma.aISettings.findUnique({ where: { id: "default" }, select: { headerEnabled: true, isEnabled: true } });
    return NextResponse.json({
      success: true,
      headerEnabled: settings?.headerEnabled ?? true,
      serviceEnabled: settings?.isEnabled ?? true,
    });
  } catch (error) {
    console.error("Gagal membaca pengaturan AI Ide Generator:", error);
    return NextResponse.json({ success: false, message: "Pengaturan AI Ide Generator gagal dimuat." }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  const admin = await requireAdmin(request);
  if (!admin) return NextResponse.json({ success: false, message: "Akses khusus admin." }, { status: 403 });
  try {
    const body = await request.json().catch(() => null);
    if (typeof body?.headerEnabled !== "boolean" || typeof body?.serviceEnabled !== "boolean") {
      return NextResponse.json({ success: false, message: "Status layanan atau tampilan header tidak valid." }, { status: 400 });
    }
    const settings = await prisma.aISettings.upsert({
      where: { id: "default" },
      create: { id: "default", headerEnabled: body.headerEnabled, isEnabled: body.serviceEnabled, updatedBy: admin.id },
      update: { headerEnabled: body.headerEnabled, isEnabled: body.serviceEnabled, updatedBy: admin.id },
      select: { headerEnabled: true, isEnabled: true },
    });
    return NextResponse.json({
      success: true,
      headerEnabled: settings.headerEnabled,
      serviceEnabled: settings.isEnabled,
      message: "Pengaturan Manajemen AI IdeBisnis Generator berhasil disimpan.",
    });
  } catch (error) {
    console.error("Gagal menyimpan pengaturan AI Ide Generator:", error);
    return NextResponse.json({ success: false, message: "Pengaturan AI Ide Generator gagal disimpan." }, { status: 500 });
  }
}
