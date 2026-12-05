import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/modules/database/server/prisma";
import { SESSION_COOKIE, verifySessionToken } from "@/modules/authentication/server/auth";
import {
  getBonusSettings,
  validateBonusSettings,
} from "@/modules/referral-policy/server/bonus-settings";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function authorize(request: NextRequest) {
  const session = verifySessionToken(
    request.cookies.get(SESSION_COOKIE)?.value
  );
  if (!session?.userId) return null;

  const admin = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { id: true, role: true },
  });

  return admin?.role === "ADMIN" ? admin : null;
}

export async function GET(request: NextRequest) {
  try {
    const admin = await authorize(request);
    if (!admin) {
      return NextResponse.json(
        { success: false, message: "Akses khusus admin." },
        { status: 403 }
      );
    }

    const data = await getBonusSettings();
    return NextResponse.json({ success: true, data });
  } catch (error) {
    console.error("Gagal memuat pengaturan bonus:", error);
    return NextResponse.json(
      { success: false, message: "Gagal memuat pengaturan bonus." },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    const admin = await authorize(request);
    if (!admin) {
      return NextResponse.json(
        { success: false, message: "Akses khusus admin." },
        { status: 403 }
      );
    }

    const body = await request.json().catch(() => null);
    const settings = body?.settings;

    if (!validateBonusSettings(settings)) {
      return NextResponse.json(
        {
          success: false,
          message: "Pengaturan tidak valid. Periksa persentase, nominal, dan jumlah level.",
        },
        { status: 400 }
      );
    }

    // The validator confirms this is JSON-safe configuration data.
    const settingsJson = settings as unknown as Prisma.InputJsonValue;

    const saved = await prisma.bonusSetting.upsert({
      where: { id: "global" },
      create: {
        id: "global",
        settings: settingsJson,
        updatedBy: admin.id,
      },
      update: {
        settings: settingsJson,
        updatedBy: admin.id,
      },
      select: {
        settings: true,
        updatedAt: true,
      },
    });

    return NextResponse.json({
      success: true,
      message: "Pengaturan bonus berhasil disimpan.",
      data: saved,
    });
  } catch (error) {
    console.error("Gagal menyimpan pengaturan bonus:", error);
    return NextResponse.json(
      { success: false, message: "Gagal menyimpan pengaturan bonus." },
      { status: 500 }
    );
  }
}
