import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/modules/database/server/prisma";
import { SESSION_COOKIE, verifySessionToken } from "@/modules/authentication/server/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const session = verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value);
    if (!session) {
      return NextResponse.json({ success: false, message: "Silakan login terlebih dahulu." }, { status: 401 });
    }

    const admin = await prisma.user.findUnique({
      where: { id: session.userId },
      select: { role: true },
    });
    if (admin?.role !== "ADMIN") {
      return NextResponse.json({ success: false, message: "Akses khusus admin." }, { status: 403 });
    }

    const now = new Date();
    const dayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    const [
      orderGroups,
      stalePendingQris,
      waitingVerification,
      pendingWithdrawals,
      pendingPointPurchases,
      failedAiJobs,
      stuckAiJobs,
      recentAiIssues,
      recentOrders,
    ] = await Promise.all([
      prisma.order.groupBy({
        by: ["status"],
        _count: { _all: true },
        _sum: { totalAmount: true },
      }),
      prisma.order.count({
        where: { status: "PENDING_QRIS", createdAt: { lt: dayAgo } },
      }),
      prisma.order.count({ where: { status: "WAITING_ADMIN_VERIFICATION" } }),
      prisma.withdrawal.count({ where: { status: "PENDING" } }),
      prisma.pointPurchase.count({ where: { status: "PENDING" } }),
      prisma.businessToolAnalysisJob.count({ where: { status: "FAILED" } }),
      prisma.businessToolAnalysisJob.count({
        where: { status: "PROCESSING", lockedUntil: { lt: now } },
      }),
      prisma.businessToolAnalysisJob.findMany({
        where: { status: { in: ["FAILED", "PROCESSING"] } },
        select: { id: true, title: true, status: true, attemptCount: true, lastError: true, lockedUntil: true, updatedAt: true },
        orderBy: { updatedAt: "desc" },
        take: 10,
      }),
      prisma.order.findMany({
        select: {
          id: true,
          status: true,
          totalAmount: true,
          createdAt: true,
          verifiedAt: true,
          user: { select: { name: true, email: true } },
          items: { select: { ebook: { select: { title: true } } } },
          agentContract: { select: { packageLevel: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 10,
      }),
    ]);

    const orders = Object.fromEntries(orderGroups.map((group) => [
      group.status,
      { count: group._count._all, amount: group._sum.totalAmount ?? 0 },
    ]));
    const paid = orders.PAID ?? { count: 0, amount: 0 };
    const pending = (orders.PENDING_QRIS?.count ?? 0) + (orders.WAITING_ADMIN_VERIFICATION?.count ?? 0);

    return NextResponse.json({
      success: true,
      generatedAt: now.toISOString(),
      summary: {
        totalOrders: orderGroups.reduce((sum, group) => sum + group._count._all, 0),
        paidOrders: paid.count,
        paidRevenue: paid.amount,
        pendingPaymentReview: pending,
        stalePendingQris,
        waitingVerification,
        pendingWithdrawals,
        pendingPointPurchases,
        failedAiJobs,
        stuckAiJobs,
      },
      orderStatuses: orders,
      recentOrders: recentOrders.map((order) => ({
        id: order.id,
        status: order.status,
        totalAmount: order.totalAmount,
        createdAt: order.createdAt,
        verifiedAt: order.verifiedAt,
        buyerName: order.user.name,
        buyerEmail: order.user.email,
        productTitles: order.items.map((item) => item.ebook.title),
        packageLevel: order.agentContract?.packageLevel ?? null,
      })),
      recentAiIssues,
      automationReadiness: {
        paymentWebhook: process.env.MIDTRANS_SERVER_KEY && process.env.MIDTRANS_SIGNATURE_KEY
          ? "CODE_READY_AWAITING_DASHBOARD_URL_AND_TEST"
          : "MISSING_MIDTRANS_CREDENTIALS",
        paymentConfirmation: "MIDTRANS_SIGNATURE_CHECK_NOT_TESTED",
        notifications: "NOT_CONFIRMED",
        backgroundOrderExpiry: process.env.CRON_SECRET
          ? "CRON_ENDPOINT_READY_SCHEDULER_NOT_VERIFIED"
          : "MISSING_CRON_SECRET",
      },
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Autopilot operations overview error:", error);
    return NextResponse.json({ success: false, message: "Ringkasan operasional gagal dimuat." }, { status: 500 });
  }
}
