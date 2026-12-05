import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { prisma } from "@/modules/database/server/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ slug: string }> };
type EventType = "PRODUCT_CLICK" | "BUY_CLICK";

function clean(value: unknown, max = 120): string | null {
  if (typeof value !== "string") return null;
  const result = value.trim().slice(0, max);
  return result || null;
}

export async function POST(request: NextRequest, context: RouteContext) {
  try {
    const { slug } = await context.params;
    const body = await request.json().catch(() => null);
    const eventType = body?.eventType as EventType;

    if (!["PRODUCT_CLICK", "BUY_CLICK"].includes(eventType)) {
      return NextResponse.json(
        { success: false, message: "Jenis aktivitas tidak valid." },
        { status: 400 }
      );
    }

    const ebook = await prisma.ebook.findUnique({
      where: { slug },
      select: { id: true },
    });
    if (!ebook) {
      return NextResponse.json(
        { success: false, message: "Ebook tidak ditemukan." },
        { status: 404 }
      );
    }

    const cookieName = "ibp_ebook_visitor";
    const visitorKey =
      request.cookies.get(cookieName)?.value || randomUUID();

    const rawReferrer = clean(body?.referrer, 500);
    let referrer: string | null = null;
    if (rawReferrer) {
      try {
        const parsed = new URL(rawReferrer);
        if (parsed.protocol === "http:" || parsed.protocol === "https:") {
          referrer = parsed.origin + parsed.pathname;
        }
      } catch {
        referrer = null;
      }
    }

    await prisma.ebookAnalyticsEvent.create({
      data: {
        id: randomUUID(),
        ebookId: ebook.id,
        eventType,
        visitorKey,
        source: clean(body?.source),
        medium: clean(body?.medium),
        campaign: clean(body?.campaign),
        term: clean(body?.term),
        content: clean(body?.content),
        referrer,
      },
    });

    const response = NextResponse.json({ success: true });
    if (!request.cookies.get(cookieName)) {
      response.cookies.set(cookieName, visitorKey, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 365,
      });
    }
    return response;
  } catch (error) {
    console.error("Gagal mencatat aktivitas ebook:", error);
    return NextResponse.json(
      { success: false, message: "Aktivitas ebook gagal dicatat." },
      { status: 500 }
    );
  }
}
