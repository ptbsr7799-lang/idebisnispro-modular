
import { NextRequest, NextResponse } from "next/server";
import { randomInt } from "node:crypto";
import { prisma } from "@/modules/database/server/prisma";
import { hashEmailOtp } from "@/modules/authentication/server/otp";
import { sendVerificationOtp } from "@/modules/authentication/server/mail";

export const runtime = "nodejs";

const OTP_RESEND_LIMIT = 5;
const OTP_RESEND_COOLDOWN = 60_000;
const OTP_EXPIRY = 10 * 60_000;

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const email =
      typeof body.email === "string"
        ? body.email.trim().toLowerCase()
        : "";

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        {
          success: false,
          message: "Email tidak valid.",
        },
        { status: 400 }
      );
    }

    // Cari OTP pendaftaran email/password terlebih dahulu.
    const pendingEmail =
      await prisma.pendingEmailVerification.findUnique({
        where: { email },
      });

    // Jika bukan pendaftaran biasa, cari verifikasi Facebook.
    const pendingOAuth = pendingEmail
      ? null
      : await prisma.pendingOAuthVerification.findUnique({
          where: { email },
        });

    if (!pendingEmail && !pendingOAuth) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Data verifikasi tidak ditemukan. Silakan ulangi proses pendaftaran atau login.",
        },
        { status: 404 }
      );
    }

    const pending = pendingEmail || pendingOAuth;

    if (!pending) {
      return NextResponse.json(
        {
          success: false,
          message: "Data verifikasi tidak ditemukan.",
        },
        { status: 404 }
      );
    }

    if (pending.expiresAt <= new Date()) {
      if (pendingEmail) {
        await prisma.pendingEmailVerification.deleteMany({
          where: { email },
        });
      } else {
        await prisma.pendingOAuthVerification.deleteMany({
          where: { email },
        });
      }

      return NextResponse.json(
        {
          success: false,
          message:
            "Kode OTP sudah kedaluwarsa. Silakan ulangi proses pendaftaran atau login.",
        },
        { status: 400 }
      );
    }

    if (pending.resendCount >= OTP_RESEND_LIMIT) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Batas pengiriman ulang OTP tercapai. Silakan ulangi proses pendaftaran atau login nanti.",
        },
        { status: 429 }
      );
    }

    const elapsed =
      Date.now() - pending.lastSentAt.getTime();

    if (elapsed < OTP_RESEND_COOLDOWN) {
      const remainingSeconds = Math.ceil(
        (OTP_RESEND_COOLDOWN - elapsed) / 1000
      );

      return NextResponse.json(
        {
          success: false,
          message: `Tunggu ${remainingSeconds} detik sebelum meminta OTP baru.`,
        },
        { status: 429 }
      );
    }

    const code = String(
      randomInt(0, 1_000_000)
    ).padStart(6, "0");

    const otpHash = hashEmailOtp(email, code);
    const now = new Date();

    // Perbarui data OTP sesuai jenis verifikasi.
    if (pendingEmail) {
      await prisma.pendingEmailVerification.update({
        where: { email },
        data: {
          otpHash,
          expiresAt: new Date(now.getTime() + OTP_EXPIRY),
          attempts: 0,
          resendCount: { increment: 1 },
          lastSentAt: now,
        },
      });
    } else {
      await prisma.pendingOAuthVerification.update({
        where: { email },
        data: {
          otpHash,
          expiresAt: new Date(now.getTime() + OTP_EXPIRY),
          attempts: 0,
          resendCount: { increment: 1 },
          lastSentAt: now,
        },
      });
    }

    try {
      await sendVerificationOtp(email, code);
    } catch (error) {
      console.error("Resend OTP email error:", error);

      return NextResponse.json(
        {
          success: false,
          message:
            "OTP belum dapat dikirim. Periksa konfigurasi SMTP atau coba kembali.",
        },
        { status: 503 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Kode OTP baru telah dikirim.",
    });
  } catch (error) {
    console.error("Resend OTP error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Tidak dapat mengirim ulang OTP.",
      },
      { status: 500 }
    );
  }
}
