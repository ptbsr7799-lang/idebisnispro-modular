import { requireMemberAccess } from "@/modules/authentication/server/member-access";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/modules/database/server/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const access = await requireMemberAccess(request);
    if (!access.ok) return access.response;

    const userId = access.userId;
    const [commissions, totals] = await Promise.all([
      prisma.commission.findMany({
        where: { agentId: userId },
        select: {
          id: true,
          orderId: true,
          amount: true,
          type: true,
          createdAt: true,
          order: { select: { agentContract: { select: { id: true } } } },
        },
        orderBy: { createdAt: "desc" },
        take: 20,
      }),
      prisma.$queryRaw<Array<{ retailTotal: number; agentTotal: number }>>`
        SELECT
          COALESCE(SUM(CASE WHEN ac."id" IS NULL THEN c."amount" ELSE 0 END), 0)::int AS "retailTotal",
          COALESCE(SUM(CASE WHEN ac."id" IS NOT NULL THEN c."amount" ELSE 0 END), 0)::int AS "agentTotal"
        FROM "Commission" c
        INNER JOIN "Order" o ON o."id" = c."orderId"
        LEFT JOIN "AgentContract" ac ON ac."paymentOrderId" = o."id"
        WHERE c."agentId" = ${userId}
      `,
    ]);

    const summary = {
      retailReferralBonus: Number(totals[0]?.retailTotal ?? 0),
      agentReferralBonus: Number(totals[0]?.agentTotal ?? 0),
    };

    const data = commissions.map(({ order, ...commission }) => {
      const isAgentPackage = Boolean(order.agentContract);
      const sourceLabel = commission.type === "AGENT_SALE"
        ? "Komisi penjualan ebook"
        : isAgentPackage
          ? "Bonus Referral Agen"
          : "Bonus Referral Retail";

      return {
        ...commission,
        category: isAgentPackage ? "AGENT" : "RETAIL",
        sourceLabel,
      };
    });

    return NextResponse.json({
      success: true,
      total: data.length,
      summary,
      data,
    });
  } catch (error) {
    console.error("Gagal memuat riwayat komisi:", error);
    return NextResponse.json(
      { success: false, message: "Riwayat komisi gagal dimuat." },
      { status: 500 }
    );
  }
}