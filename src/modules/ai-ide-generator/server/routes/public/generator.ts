import { NextResponse } from "next/server";
import { prisma } from "@/modules/database/server/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Endpoint publik hanya membaca sakelar tampilan AI Ide Generator di header.
export async function GET() {
  try {
    const settings = await prisma.aISettings.findUnique({
      where: { id: "default" },
      select: { headerEnabled: true },
    });
    return NextResponse.json({
      success: true,
      isEnabled: settings?.headerEnabled ?? true,
    }, {
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  } catch (error) {
    console.error("Gagal membaca status AI Ide Generator publik:", error);
    return NextResponse.json({ success: false, isEnabled: true }, {
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  }
}
