import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { prisma } from "@/modules/database/server/prisma";
import { SESSION_COOKIE, verifySessionToken } from "@/modules/authentication/server/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const FEATURES = [
  { key: "tools-bisnis-hpp-bep", name: "Kalkulator HPP & BEP Otomatis" },
  { key: "tools-bisnis-arus-kas", name: "Template Pembukuan Arus Kas Harian" },
  { key: "tools-bisnis-strategi-pemasaran", name: "100 Contoh Strategi Pemasaran" },
  { key: "tools-bisnis-strategi-penjualan", name: "100 Contoh Strategi Penjualan" },
  { key: "tools-bisnis-lokasi-bisnis", name: "AI Lokasi Bisnis Generator" },
  { key: "tools-bisnis-template-sop", name: "Paket 20+ Template SOP Siap Edit" },
  { key: "tools-bisnis-dashboard-kpi", name: "Dashboard KPI & Evaluasi Kinerja Karyawan" },
  { key: "tools-bisnis-kontrak-nda", name: "Template Kontrak Kerja & NDA" },
  { key: "tools-bisnis-pitch-deck", name: "Template Pitch Deck Investor" },
  { key: "tools-bisnis-proyeksi-keuangan", name: "Kalkulator Proyeksi Keuangan 3–5 Tahun" },
  { key: "tools-bisnis-mou-franchise", name: "Draf MoU & Kemitraan/Franchise" },
  { key: "tools-bisnis-ipo-readiness", name: "Checklist Kesiapan IPO" },
  { key: "tools-bisnis-valuasi-dcf", name: "Kalkulator Valuasi Perusahaan (DCF & Multiples)" },
  { key: "tools-bisnis-gcg", name: "Kerangka Tata Kelola Perusahaan (GCG)" },
  { key: "tools-bisnis-manajemen-risiko", name: "Template Manajemen Risiko & Kepatuhan (Compliance)" },
  { key: "tools-bisnis-struktur-modal", name: "Kalkulator Struktur Modal & Manajemen Utang" },
  { key: "tools-bisnis-restrukturisasi-organisasi", name: "Cetak Biru Restrukturisasi Organisasi (C-Level & Divisi)" },
  { key: "tools-bisnis-laporan-psak", name: "Template Laporan Keuangan Standar Audit (PSAK)" },
] as const;

async function getAdmin(request: NextRequest) {
  const session = verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value);
  if (!session) return { response: NextResponse.json({ success: false, message: "Silakan login terlebih dahulu." }, { status: 401 }) };
  const admin = await prisma.user.findUnique({ where: { id: session.userId }, select: { id: true, role: true } });
  if (!admin || admin.role !== "ADMIN") return { response: NextResponse.json({ success: false, message: "Akses khusus admin." }, { status: 403 }) };
  return { admin };
}

export async function GET(request: NextRequest) {
  try {
    const access = await getAdmin(request);
    if ("response" in access) return access.response;

    const search = (request.nextUrl.searchParams.get("search") || "").trim().slice(0, 100);
    const users = await prisma.user.findMany({
      where: {
        role: "USER",
        ...(search ? { OR: [
          { name: { contains: search, mode: "insensitive" } },
          { email: { contains: search, mode: "insensitive" } },
          { referralCode: { contains: search, mode: "insensitive" } },
        ] } : {}),
      },
      orderBy: [{ name: "asc" }, { createdAt: "desc" }],
      take: 100,
      select: {
        id: true, name: true, email: true, memberStatus: true, referralCode: true,
        featureEntitlements: {
          where: { featureKey: { in: FEATURES.map((feature) => feature.key) } },
          select: { featureKey: true, featureName: true, sourceOrderId: true, grantedAt: true },
        },
      },
    });

    return NextResponse.json({ success: true, features: FEATURES, data: users });
  } catch (error) {
    console.error("Gagal memuat pengaturan akses Tools Bisnis:", error);
    return NextResponse.json({ success: false, message: "Data anggota gagal dimuat." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const access = await getAdmin(request);
    if ("response" in access) return access.response;

    const body = await request.json().catch(() => null);
    const userId = typeof body?.userId === "string" ? body.userId.trim() : "";
    const featureKey = typeof body?.featureKey === "string" ? body.featureKey.trim() : "";
    const action = body?.action;

    const feature = FEATURES.find((item) => item.key === featureKey);
    if (!userId || !feature || !["GRANT", "REVOKE"].includes(action)) {
      return NextResponse.json({ success: false, message: "Data perubahan hak akses tidak valid." }, { status: 400 });
    }

    const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, role: true } });
    if (!user || user.role !== "USER") {
      return NextResponse.json({ success: false, message: "Anggota tidak ditemukan." }, { status: 404 });
    }

    if (action === "GRANT") {
      const existing = await prisma.userFeatureEntitlement.findUnique({
        where: { userId_featureKey: { userId, featureKey } },
        select: { id: true },
      });
      if (!existing) {
        await prisma.userFeatureEntitlement.create({
          data: { id: randomUUID(), userId, featureKey, featureName: feature.name },
        });
      } else {
        await prisma.userFeatureEntitlement.update({
          where: { userId_featureKey: { userId, featureKey } },
          data: { featureName: feature.name },
        });
      }
      return NextResponse.json({ success: true, message: "Hak akses berhasil diberikan." });
    }

    const deleted = await prisma.userFeatureEntitlement.deleteMany({ where: { userId, featureKey } });
    return NextResponse.json({
      success: true,
      message: deleted.count ? "Hak akses berhasil dicabut." : "Anggota tersebut belum memiliki hak akses tool ini.",
    });
  } catch (error) {
    console.error("Gagal mengubah hak akses Tools Bisnis:", error);
    return NextResponse.json({ success: false, message: "Perubahan hak akses gagal diproses." }, { status: 500 });
  }
}
