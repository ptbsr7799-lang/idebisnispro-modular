
import { NextRequest, NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { prisma } from "@/modules/database/server/prisma";
import { hashPassword } from "@/modules/authentication/server/auth";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const token =
      typeof body.token === "string" ? body.token.trim() : "";

    const password =
      typeof body.password === "string" ? body.password : "";

    if (!token || password.length < 8 || password.length > 128) {
      return NextResponse.json(
        {
          success: false,
          message: "Tautan reset tidak valid atau password tidak memenuhi ketentuan.",
        },
        { status: 400 }
      );
    }

    const tokenHash = createHash("sha256")
      .update(token)
      .digest("hex");

    const passwordHash = await hashPassword(password);

    const result = await prisma.$transaction(async (tx) => {
      const resetToken = await tx.passwordResetToken.findUnique({
        where: { token: tokenHash },
      });

      if (!resetToken || resetToken.expires <= new Date()) {
        return false;
      }

      await tx.user.update({
        where: { id: resetToken.userId },
       data: { passwordHash: passwordHash },
      });

      await tx.passwordResetToken.deleteMany({
        where: { userId: resetToken.userId },
      });

      return true;
    });

    if (!result) {
      return NextResponse.json(
        {
          success: false,
          message: "Tautan reset sudah tidak berlaku. Silakan minta tautan baru.",
        },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Password berhasil diperbarui. Silakan masuk menggunakan password baru.",
    });
  } catch (error) {
    console.error("Reset password error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Reset password gagal. Silakan coba kembali.",
      },
      { status: 500 }
    );
  }
}
