import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { prisma } from "@/modules/database/server/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ slug: string }> };

export async function POST(request: NextRequest, context: RouteContext) {
  try {
    const { slug } = await context.params;
    const ebook = await prisma.ebook.findUnique({
      where: { slug },
      select: { id: true, views: true },
    });
    if (!ebook) {
      return NextResponse.json({ success: false, message: "Ebook tidak ditemukan." }, { status: 404 });
    }

    const cookieName = "ibp_ebook_visitor";
    const visitorKey = request.cookies.get(cookieName)?.value || randomUUID();
    const created = await prisma.ebookView.createMany({
      data: [{ id: randomUUID(), ebookId: ebook.id, visitorKey }],
      skipDuplicates: true,
    });

    const updated = created.count
      ? await prisma.ebook.update({ where: { id: ebook.id }, data: { views: { increment: 1 } }, select: { views: true } })
      : { views: ebook.views };

    const response = NextResponse.json({ success: true, views: updated.views });
    if (!request.cookies.get(cookieName)) {
      response.cookies.set(cookieName, visitorKey, {
        httpOnly: true, secure: process.env.NODE_ENV === "production",
        sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 365,
      });
    }
    return response;
  } catch (error) {
    console.error("Gagal mencatat view ebook:", error);
    return NextResponse.json({ success: false, message: "View ebook gagal dicatat." }, { status: 500 });
  }
}
