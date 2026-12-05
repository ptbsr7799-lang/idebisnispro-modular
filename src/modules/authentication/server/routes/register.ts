import { NextRequest, NextResponse } from "next/server";
import { randomInt, randomUUID } from "node:crypto"; //import { randomBytes, randomInt, randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/modules/database/server/prisma";
import { hashEmailOtp } from "@/modules/authentication/server/otp";
import { hashPassword } from "@/modules/authentication/server/auth";
import { sendVerificationOtp } from "@/modules/authentication/server/mail";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";
    const referralCode = typeof body.referralCode === "string"
      ? body.referralCode.trim().toUpperCase().slice(0, 32)
      : "";

    if (name.length < 2 || name.length > 100) {
      return NextResponse.json({ success: false, message: "Nama harus 2–100 karakter." }, { status: 400 });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
      return NextResponse.json({ success: false, message: "Format email tidak valid." }, { status: 400 });
    }
    if (password.length < 8 || password.length > 128) {
      return NextResponse.json({ success: false, message: "Password harus 8–128 karakter." }, { status: 400 });
    }

    const existingUser = await prisma.user.findUnique({ where: { email }, select: { id: true } });
    if (existingUser) {
      return NextResponse.json({ success: false, message: "Email sudah terdaftar. Silakan login." }, { status: 409 });
    }

    const pending = await prisma.pendingEmailVerification.findUnique({ where: { email } });
    if (pending && Date.now() - pending.lastSentAt.getTime() < 60_000) {
      return NextResponse.json({ success: false, message: "Kode OTP baru saja dikirim. Tunggu 60 detik sebelum meminta kode baru." }, { status: 429 });
    }

    const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
    const otpHash = hashEmailOtp(email, code);
    const passwordHash = await hashPassword(password);
    const now = new Date();

    await prisma.pendingEmailVerification.upsert({
      where: { email },
      create: {
        id: randomUUID(), name, email, passwordHash,
        referralCode: referralCode || null,
        otpHash, expiresAt: new Date(now.getTime() + 10 * 60_000),
        attempts: 0, resendCount: 0, lastSentAt: now,
      },
      update: {
        name, passwordHash, referralCode: referralCode || null,
        otpHash, expiresAt: new Date(now.getTime() + 10 * 60_000),
        attempts: 0, resendCount: 0, lastSentAt: now,
      },
    });

    try {
      await sendVerificationOtp(email, code);
    } catch (mailError) {
      await prisma.pendingEmailVerification.deleteMany({ where: { email } });
      console.error("OTP email delivery error:", mailError);
      return NextResponse.json({ success: false, message: "Email OTP belum dapat dikirim. Periksa konfigurasi SMTP hosting." }, { status: 503 });
    }

    return NextResponse.json({ success: true, otpRequired: true, email, message: "Kode OTP 6 digit telah dikirim ke email Anda. Periksa juga folder Spam." }, { status: 200 });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json({ success: false, message: "Email sudah digunakan. Silakan login." }, { status: 409 });
    }
    console.error("Register OTP error:", error);
    return NextResponse.json({ success: false, message: "Pendaftaran gagal. Periksa konfigurasi server." }, { status: 500 });
  }
}
