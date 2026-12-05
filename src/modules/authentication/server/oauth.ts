
import { createHmac, randomBytes, timingSafeEqual } from "crypto";

export type OAuthProvider = "google" | "facebook";

interface OAuthStatePayload {
  provider: OAuthProvider;
  nonce: string;
  referralCode: string | null;
  issuedAt: number;
}

function getAuthSecret(): string {
  const secret = process.env.AUTH_SECRET;

  if (!secret || secret.length < 32) {
    throw new Error("AUTH_SECRET tidak valid.");
  }

  return secret;
}

function sign(value: string): string {
  return createHmac("sha256", getAuthSecret())
    .update(value)
    .digest("base64url");
}

export function getOAuthStateCookieName(
  provider: OAuthProvider
): string {
  return `idebisnispro_oauth_${provider}_state`;
}

export function createOAuthState(
  provider: OAuthProvider,
  referralCode?: string | null
): { state: string; nonce: string } {
  const safeReferralCode =
    referralCode && /^[A-Z0-9]{1,32}$/i.test(referralCode)
      ? referralCode.toUpperCase()
      : null;

  const payload: OAuthStatePayload = {
    provider,
    nonce: randomBytes(32).toString("hex"),
    referralCode: safeReferralCode,
    issuedAt: Date.now(),
  };

  const encoded = Buffer.from(JSON.stringify(payload)).toString(
    "base64url"
  );

  return {
    state: `${encoded}.${sign(encoded)}`,
    nonce: payload.nonce,
  };
}

export function verifyOAuthState(
  state: string | null,
  cookieState: string | undefined,
  provider: OAuthProvider
): OAuthStatePayload | null {
  if (!state || !cookieState || state !== cookieState) {
    return null;
  }

  const parts = state.split(".");

  if (parts.length !== 2) {
    return null;
  }

  const [encoded, signature] = parts;

  try {
    const expectedSignature = sign(encoded);
    const actual = Buffer.from(signature, "base64url");
    const expected = Buffer.from(expectedSignature, "base64url");

    if (
      actual.length !== expected.length ||
      !timingSafeEqual(actual, expected)
    ) {
      return null;
    }

    const payload = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as OAuthStatePayload;

    if (
      payload.provider !== provider ||
      typeof payload.nonce !== "string" ||
      typeof payload.issuedAt !== "number" ||
      Date.now() - payload.issuedAt > 10 * 60 * 1000 ||
      payload.issuedAt > Date.now() + 60 * 1000
    ) {
      return null;
    }

    return payload;
  } catch {
    return null;
  }
}
