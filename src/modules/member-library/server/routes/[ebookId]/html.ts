
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/modules/database/server/prisma";
import { requireMemberAccess } from "@/modules/authentication/server/member-access";
import {
  supabaseAdmin,
  EBOOKS_HTML_BUCKET,
} from "@/modules/database/server/supabase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function isSafeHtmlStoragePath(value: string): boolean {
  if (
    !value ||
    value.startsWith("/") ||
    value.includes("\\") ||
    value.includes("?") ||
    value.includes("#") ||
    value.includes("..") ||
    value.includes("%")
  ) {
    return false;
  }

  const segments = value.split("/");

  if (segments.some((segment) => !segment || segment === ".")) {
    return false;
  }

  return value.toLowerCase().endsWith(".html");
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ ebookId: string }> }
) {
  try {
    const access = await requireMemberAccess(request);

    if (!access.ok) {
      return access.response;
    }

    const { ebookId } = await context.params;

    if (!ebookId || ebookId.length > 200) {
      return NextResponse.json(
        {
          success: false,
          message: "ID ebook tidak valid.",
        },
        { status: 400 }
      );
    }

    const ebook = await prisma.ebook.findUnique({
      where: { id: ebookId },
      select: { id: true, title: true, htmlUrl: true, isFree: true },
    });

    let hasPaidAccess = false;
    if (ebook) {
      const directPurchase = await prisma.orderItem.findFirst({
        where: { ebookId, order: { userId: access.userId, status: "PAID" } },
        select: { id: true },
      });
      hasPaidAccess = Boolean(directPurchase);

      if (!hasPaidAccess) {
        const paidBundleItems = await prisma.orderItem.findMany({
          where: { order: { userId: access.userId, status: "PAID" } },
          select: { bundleSnapshot: true },
        });
        hasPaidAccess = paidBundleItems.some((item) => {
          const snapshot = item.bundleSnapshot as { productIds?: unknown } | null;
          return Array.isArray(snapshot?.productIds) &&
            snapshot.productIds.some((id) => id === ebookId);
        });
      }
    }

    const savedFreeAccess = ebook?.isFree
      ? await prisma.savedEbook.findUnique({
          where: { userId_ebookId: { userId: access.userId, ebookId } },
          select: { id: true },
        })
      : null;
    const hasAccess = Boolean(ebook && (hasPaidAccess || (ebook.isFree && savedFreeAccess)));

    if (!ebook || !hasAccess) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Ebook tidak ditemukan atau Anda belum memiliki akses untuk membacanya.",
        },
        { status: 403 }
      );
    }

    const htmlReference = ebook.htmlUrl?.trim() || "";

    if (!isSafeHtmlStoragePath(htmlReference)) {
      return NextResponse.json(
        {
          success: false,
          message: "Lokasi file HTML ebook tidak valid.",
        },
        { status: 400 }
      );
    }

    const { data, error } = await supabaseAdmin.storage
      .from(EBOOKS_HTML_BUCKET)
      .download(htmlReference);

    if (error || !data) {
      console.error("Gagal mengambil HTML ebook:", error);

      return NextResponse.json(
        {
          success: false,
          message:
            "File HTML ebook tidak ditemukan atau gagal dibuka.",
        },
        { status: 404 }
      );
    }

    const htmlContent = await data.text();

    if (
      !htmlContent ||
      htmlContent.includes("\u0000") ||
      !/<html[\s>]/i.test(htmlContent)
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Isi file HTML ebook tidak valid.",
        },
        { status: 422 }
      );
    }

    return new NextResponse(htmlContent, {
      status: 200,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Content-Disposition": "inline",
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store, max-age=0",
        "Content-Security-Policy": [
          "default-src 'none'",
          "script-src 'none'",
          "style-src 'unsafe-inline' https:",
          "img-src https: data: blob:",
          "font-src https: data:",
          "connect-src 'none'",
          "object-src 'none'",
          "base-uri 'none'",
          "form-action 'none'",
          "frame-ancestors 'self'",
        ].join("; "),
      },
    });
  } catch (error) {
    console.error("Gagal membuka HTML ebook:", error);

    return NextResponse.json(
      {
        success: false,
        message: "HTML ebook gagal dibuka.",
      },
      { status: 500 }
    );
  }
}
