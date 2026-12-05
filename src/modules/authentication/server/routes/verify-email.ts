
import { NextRequest, NextResponse } from "next/server";
import {
  randomBytes,
  randomUUID,
  timingSafeEqual,
} from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/modules/database/server/prisma";
import { hashEmailOtp } from "@/modules/authentication/server/otp";
import { setSessionCookie } from "@/modules/authentication/server/auth";

export const runtime = "nodejs";

function isValidOtp(expectedHash: string, storedHash: string) {
  const expected = Buffer.from(expectedHash, "hex");
  const stored = Buffer.from(storedHash, "hex");

  return (
    expected.length === stored.length &&
    expected.length > 0 &&
    timingSafeEqual(expected, stored)
  );
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const email =
      typeof body.email === "string"
        ? body.email.trim().toLowerCase()
        : "";

    const code =
      typeof body.code === "string"
        ? body.code.trim()
        : "";

    if (
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      !/^\d{6}$/.test(code)
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Email atau kode OTP tidak valid.",
        },
        { status: 400 }
      );
    }

    // PRIORITAS 1: Verifikasi pendaftaran email/password.
    const pendingEmail =
      await prisma.pendingEmailVerification.findUnique({
        where: { email },
      });

    if (pendingEmail) {
      if (pendingEmail.expiresAt <= new Date()) {
        await prisma.pendingEmailVerification.deleteMany({
          where: { email },
        });

        return NextResponse.json(
          {
            success: false,
            message:
              "Kode OTP sudah kedaluwarsa. Silakan daftar kembali untuk menerima kode baru.",
          },
          { status: 400 }
        );
      }

      if (pendingEmail.attempts >= 5) {
        return NextResponse.json(
          {
            success: false,
            message:
              "Batas percobaan OTP tercapai. Gunakan tombol Kirim Ulang Kode OTP setelah 60 detik.",
          },
          { status: 429 }
        );
      }

      const expectedHash = hashEmailOtp(email, code);

      if (!isValidOtp(expectedHash, pendingEmail.otpHash)) {
        await prisma.pendingEmailVerification.updateMany({
          where: {
            email,
            attempts: { lt: 5 },
          },
          data: {
            attempts: { increment: 1 },
          },
        });

        const attemptsLeft = Math.max(
          0,
          5 - (pendingEmail.attempts + 1)
        );

        return NextResponse.json(
          {
            success: false,
            message: attemptsLeft
              ? `Kode OTP salah. Sisa percobaan: ${attemptsLeft}.`
              : "Batas percobaan OTP tercapai. Gunakan tombol Kirim Ulang Kode OTP setelah 60 detik.",
          },
          { status: attemptsLeft ? 400 : 429 }
        );
      }

      const user = await prisma.$transaction(async (tx) => {
        const current =
          await tx.pendingEmailVerification.findUnique({
            where: { email },
          });

        if (
          !current ||
          current.expiresAt <= new Date() ||
          current.attempts >= 5 ||
          current.otpHash !== pendingEmail.otpHash
        ) {
          throw new Error("OTP_EXPIRED_OR_CHANGED");
        }

        const existing = await tx.user.findUnique({
          where: { email },
          select: { id: true },
        });

        if (existing) {
          throw new Error("EMAIL_ALREADY_REGISTERED");
        }

        const referrer = current.referralCode
          ? await tx.user.findUnique({
              where: {
                referralCode: current.referralCode,
              },
              select: { id: true },
            })
          : null;

        const created = await tx.user.create({
          data: {
            id: randomUUID(),
            name: current.name,
            email: current.email,
            passwordHash: current.passwordHash,
            role: "USER",
            memberStatus: "FREE",
            agentLevel: "FREE",
            referralCode: randomBytes(6)
              .toString("hex")
              .toUpperCase(),
            referredById: referrer?.id ?? null,
            emailVerifiedAt: new Date(),
          },
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
            memberStatus: true,
            agentLevel: true,
            referralCode: true,
          },
        });

        await tx.pendingEmailVerification.delete({
          where: { email },
        });

        return created;
      });

      const response = NextResponse.json({
        success: true,
        message:
          "Email berhasil diverifikasi dan akun berhasil dibuat.",
        user,
      });

      setSessionCookie(response, user.id);

      return response;
    }

    // PRIORITAS 2: Verifikasi akun Facebook.
    const pendingOAuth =
      await prisma.pendingOAuthVerification.findUnique({
        where: { email },
      });

    if (!pendingOAuth) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Data verifikasi tidak ditemukan. Silakan ulangi proses login.",
        },
        { status: 404 }
      );
    }

    if (pendingOAuth.expiresAt <= new Date()) {
      await prisma.pendingOAuthVerification.deleteMany({
        where: { email },
      });

      return NextResponse.json(
        {
          success: false,
          message:
            "Kode OTP sudah kedaluwarsa. Silakan ulangi login Facebook.",
        },
        { status: 400 }
      );
    }

    if (pendingOAuth.attempts >= 5) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Batas percobaan OTP tercapai. Gunakan tombol Kirim Ulang Kode OTP setelah 60 detik.",
        },
        { status: 429 }
      );
    }

    const expectedOAuthHash = hashEmailOtp(email, code);

    if (!isValidOtp(expectedOAuthHash, pendingOAuth.otpHash)) {
      await prisma.pendingOAuthVerification.updateMany({
        where: {
          email,
          attempts: { lt: 5 },
        },
        data: {
          attempts: { increment: 1 },
        },
      });

      const attemptsLeft = Math.max(
        0,
        5 - (pendingOAuth.attempts + 1)
      );

      return NextResponse.json(
        {
          success: false,
          message: attemptsLeft
            ? `Kode OTP salah. Sisa percobaan: ${attemptsLeft}.`
            : "Batas percobaan OTP tercapai. Gunakan tombol Kirim Ulang Kode OTP setelah 60 detik.",
        },
        { status: attemptsLeft ? 400 : 429 }
      );
    }

    const oauthResult = await prisma.$transaction(async (tx) => {
      const current =
        await tx.pendingOAuthVerification.findUnique({
          where: { email },
        });

      if (
        !current ||
        current.expiresAt <= new Date() ||
        current.attempts >= 5 ||
        current.otpHash !== pendingOAuth.otpHash
      ) {
        throw new Error("OTP_EXPIRED_OR_CHANGED");
      }

      const existingUser = await tx.user.findUnique({
        where: { email },
        select: { id: true },
      });

      if (existingUser) {
        throw new Error("EMAIL_ALREADY_REGISTERED");
      }

      const existingOAuth = await tx.oAuthAccount.findUnique({
        where: {
          provider_providerAccountId: {
            provider: current.provider,
            providerAccountId: current.providerAccountId,
          },
        },
        select: { userId: true },
      });

      if (existingOAuth) {
        throw new Error("OAUTH_ACCOUNT_ALREADY_LINKED");
      }

      const referrer = current.referralCode
        ? await tx.user.findUnique({
            where: {
              referralCode: current.referralCode,
            },
            select: { id: true },
          })
        : null;

      const created = await tx.user.create({
        data: {
          id: randomUUID(),
          name: current.name,
          email: current.email,
          passwordHash: null,
          role: "USER",
          memberStatus: "FREE",
          agentLevel: "FREE",
          referralCode: randomBytes(6)
            .toString("hex")
            .toUpperCase(),
          referredById: referrer?.id ?? null,
          emailVerifiedAt: new Date(),
        },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          memberStatus: true,
          agentLevel: true,
          referralCode: true,
        },
      });

      await tx.oAuthAccount.create({
        data: {
          id: randomUUID(),
          provider: current.provider,
          providerAccountId: current.providerAccountId,
          userId: created.id,
        },
      });

      await tx.pendingOAuthVerification.delete({
        where: { email },
      });

      return created;
    });

    const response = NextResponse.json({
      success: true,
      message:
        "Email Facebook berhasil diverifikasi dan akun berhasil dibuat.",
      user: oauthResult,
    });

    setSessionCookie(response, oauthResult.id);

    return response;
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Email atau akun OAuth sudah terdaftar. Silakan login.",
        },
        { status: 409 }
      );
    }

    if (
      error instanceof Error &&
      error.message === "EMAIL_ALREADY_REGISTERED"
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Email sudah terdaftar. Silakan login.",
        },
        { status: 409 }
      );
    }

    if (
      error instanceof Error &&
      error.message === "OAUTH_ACCOUNT_ALREADY_LINKED"
    ) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Akun Facebook sudah terhubung. Silakan login kembali.",
        },
        { status: 409 }
      );
    }

    if (
      error instanceof Error &&
      error.message === "OTP_EXPIRED_OR_CHANGED"
    ) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Kode OTP sudah berubah atau kedaluwarsa. Silakan ulangi proses verifikasi.",
        },
        { status: 400 }
      );
    }

    console.error("Verify email error:", error);

    return NextResponse.json(
      {
        success: false,
        message:
          "Verifikasi email gagal. Silakan coba kembali.",
      },
      { status: 500 }
    );
  }
}
