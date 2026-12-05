import { NextResponse } from "next/server";
import { listProjectModuleRuntimeStatus } from "@/modules/runtime";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const statuses = await listProjectModuleRuntimeStatus();
    return NextResponse.json(
      {
        success: true,
        enabledModuleIds: statuses.filter((item) => item.enabled).map((item) => item.id),
        disabledModuleIds: statuses.filter((item) => !item.enabled).map((item) => item.id),
      },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (error) {
    console.error("Public module status error:", error);
    return NextResponse.json(
      { success: false, message: "Konfigurasi modul belum tersedia." },
      { status: 503, headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  }
}
