
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/modules/database/server/prisma";
import {
  setSessionCookie,
  verifyPassword,
} from "@/modules/authentication/server/auth";

export const runtime = "nodejs";

async function verifyTurnstile(token: string): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY;

  if (!secret || !token) {
    return false;
  }

  try {
    const formData = new FormData();
    formData.append("secret", secret);
    formData.append("response", token);

    const response = await fetch(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      {
        method: "POST",
        body: formData,
        signal: AbortSignal.timeout(10000),
        cache: "no-store",
      }
    );

    if (!response.ok) {
      return false;
    }

    const result = await response.json();
    return result.success === true;
  } catch (error) {
    console.error("Turnstile verification error:", error);
    return false;
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const email =
      typeof body.email === "string"
        ? body.email.trim().toLowerCase()
        : "";

    const password =
      typeof body.password === "string" ? body.password : "";

    const turnstileToken =
      typeof body.turnstileToken === "string"
        ? body.turnstileToken
        : "";

    if (!email || !password) {
      return NextResponse.json(
        { success: false, message: "Email dan password wajib diisi." },
        { status: 400 }
      );
    }

    if (!turnstileToken || turnstileToken.length > 2048) {
      return NextResponse.json(
        {
          success: false,
          message: "Silakan selesaikan verifikasi CAPTCHA terlebih dahulu.",
        },
        { status: 400 }
      );
    }

    if (!process.env.TURNSTILE_SECRET_KEY) {
      console.error("TURNSTILE_SECRET_KEY belum dikonfigurasi.");

      return NextResponse.json(
        {
          success: false,
          message: "Konfigurasi keamanan login belum lengkap.",
        },
        { status: 503 }
      );
    }

    const captchaValid = await verifyTurnstile(turnstileToken);

    if (!captchaValid) {
      return NextResponse.json(
        {
          success: false,
          message: "Verifikasi CAPTCHA gagal atau kedaluwarsa. Silakan coba lagi.",
        },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { email },
    });

    if (!user || !user.passwordHash) {
      return NextResponse.json(
        { success: false, message: "Email atau password salah." },
        { status: 401 }
      );
    }

    const valid = await verifyPassword(password, user.passwordHash);

    if (!valid) {
      return NextResponse.json(
        { success: false, message: "Email atau password salah." },
        { status: 401 }
      );
    }

    const response = NextResponse.json({
      success: true,
      message: "Login berhasil.",
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        memberStatus: user.memberStatus,
        referralCode: user.referralCode,
      },
    });

    setSessionCookie(response, user.id);

    return response;
  } catch (error) {
    console.error("Login error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Login gagal. Periksa konfigurasi server.",
      },
      { status: 500 }
    );
  }
}
