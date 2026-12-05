import { NextRequest, NextResponse } from "next/server";
import { requireMemberAccess } from "@/lib/member-access";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const access = await requireMemberAccess(request);
  if (!access.ok) return access.response;

  try {
    const entitlements = await prisma.userFeatureEntitlement.findMany({
      where: { userId: access.userId },
      orderBy: { grantedAt: "desc" },
      select: { featureKey: true, featureName: true, grantedAt: true },
    });
    return NextResponse.json({ success: true, data: entitlements });
  } catch (error) {
    console.error("Gagal memuat hak akses fitur paket:", error);
    return NextResponse.json(
      { success: false, message: "Hak akses fitur gagal dimuat." },
      { status: 500 }
    );
  }
}
