import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/modules/database/server/prisma";
import { SESSION_COOKIE, verifySessionToken } from "@/modules/authentication/server/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function getAdmin(request: NextRequest) {
  const session = verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value);
  if (!session) return { error: NextResponse.json({ success: false, message: "Silakan login." }, { status: 401 }) };
  const user = await prisma.user.findUnique({ where: { id: session.userId }, select: { id: true, role: true } });
  if (!user || user.role !== "ADMIN") return { error: NextResponse.json({ success: false, message: "Akses khusus admin." }, { status: 403 }) };
  return { admin: user };
}

function periodKey() {
  const p = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit" }).formatToParts(new Date());
  return (p.find(x => x.type === "year")?.value || "") + "-" + (p.find(x => x.type === "month")?.value || "");
}

export async function GET(request: NextRequest) {
  try {
    const access = await getAdmin(request);
    if ("error" in access) return access.error;
    const period = periodKey();
    const [settings, total, usage] = await Promise.all([
      prisma.businessLocationToolSettings.findUnique({ where: { id: "default" } }),
      prisma.businessLocationToolUsage.aggregate({ where: { periodKey: period }, _sum: { usedCount: true }, _count: { _all: true } }),
      prisma.businessLocationToolUsage.findMany({
        where: { periodKey: period }, orderBy: { usedCount: "desc" }, take: 100,
        include: { user: { select: { name: true, email: true } } },
      }),
    ]);
    return NextResponse.json({
      success: true, periodKey: period,
      settings: { isEnabled: settings?.isEnabled ?? false, monthlyQuota: settings?.monthlyQuota ?? 5 },
      summary: { totalUses: total._sum.usedCount || 0, membersUsed: total._count._all },
      usage: usage.map(row => ({ userId: row.userId, name: row.user.name, email: row.user.email, usedCount: row.usedCount })),
    });
  } catch (error) {
    console.error("Gagal memuat pengaturan AI Lokasi Bisnis:", error);
    return NextResponse.json({ success: false, message: "Data pengaturan gagal dimuat." }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const access = await getAdmin(request);
    if ("error" in access) return access.error;
    const body = await request.json().catch(() => null);
    if (typeof body?.isEnabled !== "boolean" || !Number.isInteger(body?.monthlyQuota) || body.monthlyQuota < 1 || body.monthlyQuota > 1000) {
      return NextResponse.json({ success: false, message: "Status aktif dan kuota 1–1.000 analisis per bulan wajib diisi." }, { status: 400 });
    }
    const settings = await prisma.businessLocationToolSettings.upsert({
      where: { id: "default" },
      create: { id: "default", isEnabled: body.isEnabled, monthlyQuota: body.monthlyQuota, updatedBy: access.admin.id },
      update: { isEnabled: body.isEnabled, monthlyQuota: body.monthlyQuota, updatedBy: access.admin.id },
    });
    return NextResponse.json({ success: true, settings: { isEnabled: settings.isEnabled, monthlyQuota: settings.monthlyQuota }, message: "Pengaturan AI Lokasi Bisnis berhasil disimpan." });
  } catch (error) {
    console.error("Gagal menyimpan pengaturan AI Lokasi Bisnis:", error);
    return NextResponse.json({ success: false, message: "Pengaturan gagal disimpan." }, { status: 500 });
  }
}
