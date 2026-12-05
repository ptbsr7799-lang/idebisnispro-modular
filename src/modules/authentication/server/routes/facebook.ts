
import { NextRequest, NextResponse } from "next/server";
import {
  createOAuthState,
  getOAuthStateCookieName,
} from "@/modules/authentication/server/oauth";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const appId = process.env.FACEBOOK_CLIENT_ID;
  const redirectUri = process.env.FACEBOOK_REDIRECT_URI;

  if (!appId || !redirectUri) {
    return NextResponse.redirect(
      new URL("/?auth_error=facebook_config", request.url)
    );
  }

  const referralCode = request.nextUrl.searchParams
    .get("ref")
    ?.trim();

  const { state } = createOAuthState(
    "facebook",
    referralCode
  );

  const facebookUrl = new URL(
    "https://www.facebook.com/v24.0/dialog/oauth"
  );

  facebookUrl.searchParams.set("client_id", appId);
  facebookUrl.searchParams.set("redirect_uri", redirectUri);
  facebookUrl.searchParams.set("response_type", "code");
  facebookUrl.searchParams.set("scope", "email,public_profile");
  facebookUrl.searchParams.set("state", state);

  const response = NextResponse.redirect(facebookUrl);

  response.cookies.set(
    getOAuthStateCookieName("facebook"),
    state,
    {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 600,
    }
  );

  return response;
}
