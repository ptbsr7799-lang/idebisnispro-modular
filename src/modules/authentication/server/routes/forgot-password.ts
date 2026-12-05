
import { NextRequest, NextResponse } from "next/server";
import {
  createHash,
  randomBytes,
  randomUUID,
} from "node:crypto";
import { prisma } from "@/modules/database/server/prisma";
import { sendPasswordResetEmail } from "@/modules/authentication/server/mail";

export const runtime = "nodejs";

const GENERIC_MESSAGE =
  "Jika email terdaftar, instruksi reset password akan dikirim. Silakan periksa email Anda.";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const email =
      typeof body.email === "string"
        ? body.email.trim().toLowerCase()
        : "";

    if (!email || email.length > 254) {
      return NextResponse.json({
        success: true,
        message: GENERIC_MESSAGE,
      });
    }

    const user = await prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        email: true,
      },
    });

    if (!user) {
      return NextResponse.json({
        success: true,
        message: GENERIC_MESSAGE,
      });
    }

    const rawToken = randomBytes(32).toString("base64url");

    const tokenHash = createHash("sha256")
      .update(rawToken)
      .digest("hex");

    const expires = new Date(Date.now() + 30 * 60 * 1000);

    await prisma.$transaction(async (tx) => {
      await tx.passwordResetToken.deleteMany({
        where: { userId: user.id },
      });

      await tx.passwordResetToken.create({
        data: {
          id: randomUUID(),
          token: tokenHash,
          userId: user.id,
          expires,
        },
      });
    });

    const configuredUrl =
      process.env.NEXT_PUBLIC_SITE_URL?.trim();

    const baseUrl = configuredUrl
      ? new URL(configuredUrl)
      : new URL(request.nextUrl.origin);

    if (baseUrl.protocol !== "https:" &&
        baseUrl.hostname !== "localhost") {
      throw new Error("URL website harus menggunakan HTTPS.");
    }

    const resetUrl = new URL("/reset-password", baseUrl);
    resetUrl.searchParams.set("token", rawToken);

    try {
      await sendPasswordResetEmail(user.email, resetUrl.toString());
    } catch (emailError) {
      // Jangan biarkan token yang gagal dikirim tetap aktif.
      await prisma.passwordResetToken.deleteMany({
        where: { userId: user.id },
      });

      throw emailError;
    }

    const responseData: {
      success: boolean;
      message: string;
      developmentResetUrl?: string;
    } = {
      success: true,
      message: GENERIC_MESSAGE,
    };

    // Tautan pengujian hanya tersedia di development.
    if (process.env.NODE_ENV === "development") {
      responseData.developmentResetUrl = resetUrl.toString();
    }

    return NextResponse.json(responseData);
  } catch (error) {
    console.error("Forgot password error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Permintaan reset password gagal. Silakan coba kembali.",
      },
      { status: 500 }
    );
  }
}
