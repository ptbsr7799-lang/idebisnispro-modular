import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/modules/database/server/prisma";
import { getBonusSettings } from "@/modules/referral-policy/server/bonus-settings";
import { getRetailReferralPosition } from "@/modules/agent-referral/server/retail-referral-entitlement";
import { SESSION_COOKIE, verifySessionToken } from "@/modules/authentication/server/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const LEVEL_NAMES = ["Karip", "Sahabat", "Saudara", "Teman"];

export async function GET(request: NextRequest) {
  try {
    const token = request.cookies.get(SESSION_COOKIE)?.value;
    const session = verifySessionToken(token);

    if (!session) {
      return NextResponse.json(
        { success: false, message: "Silakan login untuk melihat daftar referral." },
        { status: 401 }
      );
    }

    const [owner, { settings }] = await Promise.all([
      prisma.user.findUnique({
        where: { id: session.userId },
        select: { id: true, memberStatus: true },
      }),
      getBonusSettings(),
    ]);

    if (!owner) {
      return NextResponse.json(
        { success: false, message: "Pengguna tidak ditemukan." },
        { status: 401 }
      );
    }

    const position = settings.activeReferralMode === "LEVEL_1"
      ? await prisma.$transaction((tx) => getRetailReferralPosition(tx, owner.id, owner.memberStatus, settings))
      : null;
    const levelOneRate = position?.rate ?? (owner.memberStatus === "FREE"
      ? settings.retail.freeRate
      : settings.retail.activeCategoryRates.UMUM);

    const levelCount = settings.activeReferralMode === "LEVEL_4" ? 4 : 1;
    const levels = [];
    const seenIds = new Set<string>([owner.id]);
    let parentIds = [owner.id];

    for (let index = 0; index < levelCount; index++) {
      const members = parentIds.length
        ? await prisma.user.findMany({
            where: {
              referredById: { in: parentIds },
              id: { notIn: Array.from(seenIds) },
            },
            select: {
              id: true,
              name: true,
              memberStatus: true,
              agentLevel: true,
              createdAt: true,
            },
            orderBy: { createdAt: "desc" },
          })
        : [];

      for (const member of members) seenIds.add(member.id);
      parentIds = members.map((member) => member.id);

      levels.push({
        level: index + 1,
        name: LEVEL_NAMES[index],
        rate:
          settings.activeReferralMode === "LEVEL_1"
            ? levelOneRate
            : index === 0 && owner.memberStatus === "FREE"
              ? settings.retail.freeRate
              : owner.memberStatus === "FREE"
                ? 0
                : settings.retail.levelRates[index] ?? 0,
        members: members.map((member) => ({
          id: member.id,
          name: member.name,
          status: member.memberStatus,
          agentLevel: member.agentLevel,
          createdAt: member.createdAt,
        })),
        total: members.length,
        active: members.filter((member) => member.memberStatus === "AKTIF").length,
        free: members.filter((member) => member.memberStatus === "FREE").length,
      });
    }

    const total = levels.reduce((sum, level) => sum + level.total, 0);
    const active = levels.reduce((sum, level) => sum + level.active, 0);

    return NextResponse.json({
      success: true,
      referralMode: settings.activeReferralMode,
      position: position ?? undefined,
      ratesByCategory: settings.activeReferralMode === "LEVEL_1" && owner.memberStatus === "AKTIF" ? settings.retail.activeCategoryRates : undefined,
      total,
      active,
      free: total - active,
      levels,
    });
  } catch (error) {
    console.error("Referral list error:", error);
    return NextResponse.json(
      { success: false, message: "Gagal memuat daftar referral." },
      { status: 500 }
    );
  }
}
