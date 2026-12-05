import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/modules/database/server/prisma";
import { SESSION_COOKIE, verifySessionToken } from "@/modules/authentication/server/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const session = verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value);
    if (!session) {
      return NextResponse.json({ success: false, message: "Silakan login terlebih dahulu." }, { status: 401 });
    }

    const entitlements = await prisma.userFeatureEntitlement.findMany({
      where: {
        userId: session.userId,
        featureKey: { startsWith: "tools-bisnis-" },
      },
      select: { featureKey: true, featureName: true, grantedAt: true },
      orderBy: { grantedAt: "desc" },
    });

    // Hak akses anggota ditentukan hanya oleh UserFeatureEntitlement.
    // Status layanan aktif/nonaktif dikelola terpisah dan tidak boleh mengunci
    // tampilan hak akses yang sudah diberikan Admin.
    const data = entitlements
      .filter((item) => item.featureKey !== "tools-bisnis-bmc-validasi")
      .map((item) => ({
        ...item,
        featureName: item.featureKey === "tools-bisnis-lokasi-bisnis"
          ? "AI Lokasi Bisnis Generator"
          : item.featureName,
      }));
    return NextResponse.json({ success: true, data });
  } catch (error) {
    console.error("Gagal memuat hak akses Tools Bisnis:", error);
    return NextResponse.json({ success: false, message: "Hak akses Tools Bisnis gagal dimuat." }, { status: 500 });
  }
}
