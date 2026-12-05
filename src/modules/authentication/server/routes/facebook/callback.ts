
import {
  createHmac,
  randomBytes,
  randomUUID,
} from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/modules/database/server/prisma";
import {
  getOAuthStateCookieName,
  verifyOAuthState,
} from "@/modules/authentication/server/oauth";
import { setSessionCookie } from "@/modules/authentication/server/auth";
import { hashEmailOtp } from "@/modules/authentication/server/otp";
import { sendVerificationOtp } from "@/modules/authentication/server/mail";

export const runtime = "nodejs";

function redirectError(
  request: NextRequest,
  reason = "facebook_failed"
) {
  const response = NextResponse.redirect(
    new URL(`/?auth_error=${reason}`, request.url)
  );

  response.cookies.delete(
    getOAuthStateCookieName("facebook")
  );

  return response;
}

export async function GET(request: NextRequest) {
  try {
    const code = request.nextUrl.searchParams.get("code");
    const state = request.nextUrl.searchParams.get("state");

    const cookieState = request.cookies.get(
      getOAuthStateCookieName("facebook")
    )?.value;

    const oauthState = verifyOAuthState(
      state,
      cookieState,
      "facebook"
    );

    if (!oauthState || !code) {
      return redirectError(request);
    }

    const appId = process.env.FACEBOOK_CLIENT_ID;
    const appSecret = process.env.FACEBOOK_CLIENT_SECRET;
    const redirectUri = process.env.FACEBOOK_REDIRECT_URI;

    if (!appId || !appSecret || !redirectUri) {
      return redirectError(request);
    }

    // Tukarkan authorization code dengan access token.
    const tokenUrl = new URL(
      "https://graph.facebook.com/v24.0/oauth/access_token"
    );

    tokenUrl.searchParams.set("client_id", appId);
    tokenUrl.searchParams.set("client_secret", appSecret);
    tokenUrl.searchParams.set("redirect_uri", redirectUri);
    tokenUrl.searchParams.set("code", code);

    const tokenResponse = await fetch(tokenUrl, {
      cache: "no-store",
    });

    if (!tokenResponse.ok) {
      return redirectError(request);
    }

    const tokenData = await tokenResponse.json();

    if (
      typeof tokenData.access_token !== "string" ||
      !tokenData.access_token
    ) {
      return redirectError(request);
    }

    const accessToken = tokenData.access_token;

    // App Secret Proof untuk permintaan Graph API.
    const appSecretProof = createHmac(
      "sha256",
      appSecret
    )
      .update(accessToken)
      .digest("hex");

    // Ambil identitas akun Facebook.
    const profileUrl = new URL(
      "https://graph.facebook.com/v24.0/me"
    );

    profileUrl.searchParams.set("fields", "id,name,email");
    profileUrl.searchParams.set("access_token", accessToken);
    profileUrl.searchParams.set("appsecret_proof", appSecretProof);

    const profileResponse = await fetch(profileUrl, {
      cache: "no-store",
    });

    if (!profileResponse.ok) {
      return redirectError(request);
    }

    const profile = await profileResponse.json();

    if (
      typeof profile.id !== "string" ||
      typeof profile.email !== "string" ||
      !profile.email.trim()
    ) {
      return redirectError(request, "facebook_email_required");
    }

    const providerAccountId = profile.id;
    const email = profile.email.trim().toLowerCase();
    const name =
      typeof profile.name === "string" && profile.name.trim()
        ? profile.name.trim()
        : email.split("@")[0];

    // Jika akun Facebook sudah terhubung, langsung login.
    const existingOAuth = await prisma.oAuthAccount.findUnique({
      where: {
        provider_providerAccountId: {
          provider: "FACEBOOK",
          providerAccountId,
        },
      },
      select: {
        userId: true,
      },
    });

    if (existingOAuth) {
      const response = NextResponse.redirect(
        new URL("/", request.url)
      );

      response.cookies.delete(
        getOAuthStateCookieName("facebook")
      );

      setSessionCookie(response, existingOAuth.userId);

      return response;
    }

    // Jangan otomatis menghubungkan akun berdasarkan email saja.
    const existingUser = await prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });

    if (existingUser) {
      return redirectError(
        request,
        "facebook_account_exists"
      );
    }

    // Cari referral tanpa membuat akun dahulu.
    const referral = oauthState.referralCode
      ? await prisma.user.findUnique({
          where: {
            referralCode: oauthState.referralCode,
          },
          select: { id: true },
        })
      : null;

    // Buat OTP enam digit.
    const otp = randomBytes(4)
      .readUInt32BE(0)
      .toString()
      .padStart(10, "0")
      .slice(0, 6);

    const now = new Date();
    const expiresAt = new Date(
      now.getTime() + 10 * 60 * 1000
    );

    // Simpan verifikasi sementara, bukan akun pengguna.
    await prisma.pendingOAuthVerification.upsert({
      where: { email },
      create: {
        id: randomUUID(),
        name,
        email,
        provider: "FACEBOOK",
        providerAccountId,
        referralCode: referral ? oauthState.referralCode : null,
        otpHash: hashEmailOtp(email, otp),
        expiresAt,
        attempts: 0,
        resendCount: 0,
        lastSentAt: now,
      },
      update: {
        name,
        provider: "FACEBOOK",
        providerAccountId,
        referralCode: referral ? oauthState.referralCode : null,
        otpHash: hashEmailOtp(email, otp),
        expiresAt,
        attempts: 0,
        resendCount: 0,
        lastSentAt: now,
      },
    });

    // Kirim OTP ke email Facebook.
    await sendVerificationOtp(email, otp);

    const response = NextResponse.redirect(
      new URL(
        `/?oauth_verify=facebook&email=${encodeURIComponent(email)}`,
        request.url
      )
    );

    response.cookies.delete(
      getOAuthStateCookieName("facebook")
    );

    return response;
  } catch (error) {
    console.error("Facebook OAuth callback error:", error);
    return redirectError(request);
  }
}
