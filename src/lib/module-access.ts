import { NextResponse } from "next/server";
import { isProjectModuleEnabled } from "@/modules/runtime";

export async function moduleDisabledResponse(moduleId: string): Promise<NextResponse | null> {
  try {
    const enabled = await isProjectModuleEnabled(moduleId);
    if (enabled) return null;

    return NextResponse.json(
      {
        success: false,
        code: "MODULE_DISABLED",
        message: "Fitur ini sedang dinonaktifkan oleh administrator.",
      },
      { status: 404 }
    );
  } catch (error) {
    // Sebelum migrasi ProjectModuleSetting diterapkan, pertahankan default aktif.
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      error.code === "P2021"
    ) {
      return null;
    }

    console.error("Module access guard failed:", moduleId, error);
    return NextResponse.json(
      {
        success: false,
        code: "MODULE_STATUS_UNAVAILABLE",
        message: "Status modul tidak dapat diverifikasi. Coba kembali beberapa saat lagi.",
      },
      { status: 503 }
    );
  }
}
