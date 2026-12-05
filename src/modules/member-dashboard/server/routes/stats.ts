
import { requireMemberAccess } from "@/modules/authentication/server/member-access";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/modules/database/server/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    // Periksa sesi pengguna yang sedang login.
    
const access = await requireMemberAccess(request);

if (!access.ok) {
  return access.response;
}

const userId = access.userId;


    // Hitung pengguna yang mendaftar melalui referral pengguna ini.
    const totalDownline = await prisma.user.count({
      where: {
         referredById: userId,
      },
    });

    return NextResponse.json({
      success: true,
      data: {
        totalDownline,
      },
    });
  } catch (error) {
    console.error("Gagal memuat statistik member:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Statistik member gagal dimuat.",
      },
      { status: 500 }
    );
  }
}
