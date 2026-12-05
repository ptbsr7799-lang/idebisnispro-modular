
import { NextResponse } from "next/server";
import { clearSessionCookie } from "@/modules/authentication/server/auth";

export async function POST() {
  const response = NextResponse.json({
    success: true,
    message: "Logout berhasil.",
  });

  clearSessionCookie(response);

  return response;
}
