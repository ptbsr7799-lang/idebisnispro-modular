
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/modules/database/server/prisma";
import {
  SESSION_COOKIE,
  verifySessionToken,
} from "@/modules/authentication/server/auth";

export async function requireMemberAccess(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const session = verifySessionToken(token);

  if (!session) {
    return {
      ok: false as const,
      response: NextResponse.json(
        {
          success: false,
          message: "Silakan login terlebih dahulu.",
        },
        { status: 401 }
      ),
    };
  }

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: {
      id: true,
      role: true,
    },
  });

  if (!user) {
    return {
      ok: false as const,
      response: NextResponse.json(
        {
          success: false,
          message: "Akun tidak ditemukan. Silakan login kembali.",
        },
        { status: 401 }
      ),
    };
  }

  if (user.role === "ADMIN") {
    return {
      ok: false as const,
      response: NextResponse.json(
        {
          success: false,
          message: "Akses ditolak. Halaman ini khusus member.",
        },
        { status: 403 }
      ),
    };
  }

  return {
    ok: true as const,
    userId: user.id,
  };
}
