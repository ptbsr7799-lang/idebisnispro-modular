import { createHash } from "node:crypto";

export function hashEmailOtp(email: string, code: string): string {
  const secret = process.env.OTP_HASH_SECRET || process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("OTP_HASH_SECRET atau AUTH_SECRET minimal 32 karakter wajib dikonfigurasi.");
  }
  return createHash("sha256").update(`${email}:${code}:${secret}`).digest("hex");
}
