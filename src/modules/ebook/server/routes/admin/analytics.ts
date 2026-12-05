import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/modules/database/server/prisma";
import { SESSION_COOKIE, verifySessionToken } from "@/modules/authentication/server/auth";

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

function unique<T>(items: T[]) {
  return new Set(items).size;
}

type EbookAnalyticsEventWithRelations = Prisma.EbookAnalyticsEventGetPayload<{
  include: {
    ebook: { select: { id: true; title: true } };
    order: { select: { status: true; totalAmount: true } };
  };
}>;

function summarize(events: EbookAnalyticsEventWithRelations[]) {
  const product = events.filter((e) => e.eventType === "PRODUCT_CLICK");
  const buy = events.filter((e) => e.eventType === "BUY_CLICK");
  const checkout = events.filter((e) => e.eventType === "CHECKOUT_STARTED");
  const paidOrders = new Map<string, number>();
  for (const event of checkout) {
    if (event.order?.status === "PAID" && event.orderId) {
      paidOrders.set(event.orderId, Number(event.order.totalAmount || 0));
    }
  }
  const revenue = [...paidOrders.values()].reduce((sum, amount) => sum + amount, 0);
  const uniqueVisitors = unique(product.map((e) => e.visitorKey));
  const convertedVisitors = unique(checkout.filter((e) => e.order?.status === "PAID").map((e) => e.visitorKey));
  return {
    productClicks: product.length,
    uniqueVisitors,
    convertedVisitors,
    buyClicks: buy.length,
    checkoutStarted: unique(checkout.map((e) => e.orderId || e.id)),
    paidOrders: paidOrders.size,
    revenue,
    visitorToPaidRate: uniqueVisitors ? Number(((convertedVisitors / uniqueVisitors) * 100).toFixed(2)) : 0,
    checkoutToPaidRate: checkout.length ? Number(((paidOrders.size / unique(checkout.map((e) => e.orderId || e.id))) * 100).toFixed(2)) : 0,
  };
}

export async function GET(request: NextRequest) {
  try {
    const admin = await requireAdmin(request);
    if (!admin) {
      return NextResponse.json(
        { success: false, message: "Akses khusus admin." },
        { status: 403 }
      );
    }

    const params = request.nextUrl.searchParams;
    const fromValue = params.get("from");
    const toValue = params.get("to");
    const ebookId = params.get("ebookId") || "";
    const from = fromValue ? new Date(fromValue + "T00:00:00.000+07:00") : null;
    const to = toValue ? new Date(toValue + "T23:59:59.999+07:00") : null;

    if ((from && Number.isNaN(from.getTime())) || (to && Number.isNaN(to.getTime()))) {
      return NextResponse.json({ success: false, message: "Rentang tanggal tidak valid." }, { status: 400 });
    }

    const where: Prisma.EbookAnalyticsEventWhereInput = {};
    if (ebookId) where.ebookId = ebookId;
    if (from || to) {
      where.createdAt = {};
      if (from) where.createdAt.gte = from;
      if (to) where.createdAt.lte = to;
    }

    const [events, ebooks] = await Promise.all([
      prisma.ebookAnalyticsEvent.findMany({
        where,
        include: {
          ebook: { select: { id: true, title: true } },
          order: { select: { status: true, totalAmount: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 20000,
      }),
      prisma.ebook.findMany({
        select: { id: true, title: true },
        orderBy: { title: "asc" },
      }),
    ]);

    const summary = summarize(events);
    const ebookGroups = new Map<string, EbookAnalyticsEventWithRelations[]>();
    for (const event of events) {
      const group = ebookGroups.get(event.ebookId) || [];
      group.push(event);
      ebookGroups.set(event.ebookId, group);
    }
    const perEbook = [...ebookGroups.entries()].map(([id, rows]) => ({
      ebookId: id,
      title: rows[0]?.ebook?.title || "Ebook",
      ...summarize(rows),
    })).sort((a, b) => b.paidOrders - a.paidOrders || b.productClicks - a.productClicks);

    const campaignGroups = new Map<string, EbookAnalyticsEventWithRelations[]>();
    for (const event of events) {
      if (event.eventType !== "PRODUCT_CLICK" && event.eventType !== "BUY_CLICK" && event.eventType !== "CHECKOUT_STARTED") continue;
      const source = event.source || "(langsung / tidak diketahui)";
      const medium = event.medium || "(tanpa medium)";
      const campaign = event.campaign || "(tanpa nama kampanye)";
      const key = [source, medium, campaign].join("|||");
      const group = campaignGroups.get(key) || [];
      group.push(event);
      campaignGroups.set(key, group);
    }
    const campaigns = [...campaignGroups.entries()].map(([key, rows]) => {
      const [source, medium, campaign] = key.split("|||");
      return { source, medium, campaign, ...summarize(rows) };
    }).sort((a, b) => b.paidOrders - a.paidOrders || b.productClicks - a.productClicks);

    return NextResponse.json({
      success: true,
      filters: { from: fromValue, to: toValue, ebookId },
      summary,
      ebooks,
      perEbook,
      campaigns,
      truncated: events.length === 20000,
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Gagal memuat analitik ebook:", error);
    return NextResponse.json(
      { success: false, message: "Laporan analitik ebook gagal dimuat." },
      { status: 500 }
    );
  }
}
