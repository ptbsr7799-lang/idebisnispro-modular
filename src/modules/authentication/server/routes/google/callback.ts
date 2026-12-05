
import { randomBytes, randomUUID } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { OAuth2Client } from "google-auth-library";
import { prisma } from "@/modules/database/server/prisma";
import {
  getOAuthStateCookieName,
  verifyOAuthState,
} from "@/modules/authentication/server/oauth";
import { setSessionCookie } from "@/modules/authentication/server/auth";

export const runtime = "nodejs";



function redirectError(request: NextRequest) {
  const response = NextResponse.redirect(
    new URL("/?auth_error=google_failed", request.url)
  );

  response.cookies.delete(
    getOAuthStateCookieName("google")
  );

  return response;
}

export async function GET(request: NextRequest) {
  try {
    const code = request.nextUrl.searchParams.get("code");
    const state = request.nextUrl.searchParams.get("state");
    const cookieState = request.cookies.get(
      getOAuthStateCookieName("google")
    )?.value;

    const oauthState = verifyOAuthState(
      state,
      cookieState,
      "google"
    );

    if (!oauthState || !code) {
      return redirectError(request);
    }

    const clientId = process.env.GOOGLE_CLIENT_ID;
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
    const redirectUri = process.env.GOOGLE_REDIRECT_URI;

    if (!clientId || !clientSecret || !redirectUri) {
      return redirectError(request);
    }
	const googleClient = new OAuth2Client(
  clientId,
  clientSecret,
  redirectUri
);
    const { tokens } = await googleClient.getToken({
      code,
      redirect_uri: redirectUri,
    });

    if (!tokens.id_token) {
      return redirectError(request);
    }

    const ticket = await googleClient.verifyIdToken({
      idToken: tokens.id_token,
      audience: clientId,
    });

    const payload = ticket.getPayload();

    if (
      !payload ||
      !payload.sub ||
      !payload.email ||
      payload.email_verified !== true ||
      payload.nonce !== oauthState.nonce
    ) {
      return redirectError(request);
    }

    const providerAccountId = payload.sub;
    const email = payload.email.trim().toLowerCase();
    const name = payload.name?.trim() || email.split("@")[0];

    const existingOAuth = await prisma.oAuthAccount.findUnique({
      where: {
        provider_providerAccountId: {
          provider: "GOOGLE",
          providerAccountId,
        },
      },
      include: { user: true },
    });

    let user;

    if (existingOAuth) {
      user = existingOAuth.user;
    } else {
      const existingUser = await prisma.user.findUnique({
        where: { email },
      });

      if (existingUser) {
        user = await prisma.$transaction(async (tx) => {
          await tx.oAuthAccount.create({
            data: {
              id: randomUUID(),
              provider: "GOOGLE",
              providerAccountId,
              userId: existingUser.id,
            },
          });

          return tx.user.update({
            where: { id: existingUser.id },
            data: {
              emailVerifiedAt:
                existingUser.emailVerifiedAt ?? new Date(),
            },
          });
        });
      } else {
        const referral = oauthState.referralCode
          ? await prisma.user.findUnique({
              where: {
                referralCode: oauthState.referralCode,
              },
              select: { id: true },
            })
          : null;

        user = await prisma.$transaction(async (tx) => {
          const newUser = await tx.user.create({
            data: {
              id: randomUUID(),
              name,
              email,
              emailVerifiedAt: new Date(),
              passwordHash: null,
              role: "USER",
              memberStatus: "FREE",
              agentLevel: "FREE",
              referralCode: randomBytes(6)
                .toString("hex")
                .toUpperCase(),
              referredById: referral?.id ?? null,
            },
          });

          await tx.oAuthAccount.create({
            data: {
              id: randomUUID(),
              provider: "GOOGLE",
              providerAccountId,
              userId: newUser.id,
            },
          });

          return newUser;
        });
      }
    }

    const response = NextResponse.redirect(
      new URL("/", request.url)
    );

    response.cookies.delete(
      getOAuthStateCookieName("google")
    );

    setSessionCookie(response, user.id);

    return response;
  } catch (error) {
    console.error("Google OAuth callback error:", error);
    return redirectError(request);
  }
}
