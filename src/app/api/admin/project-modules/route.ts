import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/auth";
import { PROJECT_MODULES, getProjectModule, getModuleRegistrySummary } from "@/modules/registry";
import { listProjectModuleRuntimeStatus, setProjectModuleEnabled } from "@/modules/runtime";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function requireAdmin(request: NextRequest) {
  const session = verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value);
  if (!session) return null;
  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { id: true, role: true },
  });
  return user?.role === "ADMIN" ? user : null;
}

export async function GET(request: NextRequest) {
  const admin = await requireAdmin(request);
  if (!admin) {
    return NextResponse.json({ success: false, message: "Akses khusus admin." }, { status: 403 });
  }

  try {
    const runtimeStatuses = await listProjectModuleRuntimeStatus();
    const statusById = new Map(runtimeStatuses.map((status) => [status.id, status]));
    const data = PROJECT_MODULES.map((module) => ({
      ...module,
      ...(statusById.get(module.id) ?? {}),
    }));

    return NextResponse.json({
      success: true,
      data,
      summary: getModuleRegistrySummary(),
    });
  } catch (error) {
    console.error("Project module settings GET error:", error);
    return NextResponse.json(
      { success: false, message: "Status modul proyek gagal dimuat." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  const admin = await requireAdmin(request);
  if (!admin) {
    return NextResponse.json({ success: false, message: "Akses khusus admin." }, { status: 403 });
  }

  try {
    const body = await request.json();
    const moduleId = typeof body.moduleId === "string" ? body.moduleId.trim() : "";
    const enabled = body.enabled;

    if (!moduleId || typeof enabled !== "boolean") {
      return NextResponse.json(
        { success: false, message: "ID modul dan status aktif wajib valid." },
        { status: 400 }
      );
    }
    if (!getProjectModule(moduleId)) {
      return NextResponse.json({ success: false, message: "Modul tidak ditemukan." }, { status: 404 });
    }

    const setting = await setProjectModuleEnabled(moduleId, enabled, admin.id);
    return NextResponse.json({
      success: true,
      data: setting,
      message: enabled ? "Modul berhasil diaktifkan." : "Modul berhasil dinonaktifkan.",
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Pengaturan modul gagal disimpan.";
    return NextResponse.json({ success: false, message }, { status: 409 });
  }
}
