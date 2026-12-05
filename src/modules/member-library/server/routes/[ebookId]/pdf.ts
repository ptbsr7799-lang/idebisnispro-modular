
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/modules/database/server/prisma";
import { requireMemberAccess } from "@/modules/authentication/server/member-access";
import {
  supabaseAdmin,
  EBOOKS_BUCKET,
} from "@/modules/database/server/supabase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function isExternalPdfUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

function isSafeStoragePath(value: string): boolean {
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

  return value.toLowerCase().endsWith(".pdf");
}


function createPdfResponse(
  buffer: Buffer,
  request: NextRequest,
  title: string
) {
  const safeTitle = title
    .replace(/[\\/:*?"<>|]/g, "")
    .trim() || "Ebook";

  const filename = `${safeTitle}.pdf`;
  const range = request.headers.get("range");

  const headers = new Headers({
    "Content-Type": "application/pdf",
    "Content-Disposition": `inline; filename="ebook.pdf"; filename*=UTF-8''${encodeURIComponent(filename)}`,
    "Accept-Ranges": "bytes",
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": "private, no-store, max-age=0",
  });

  if (range) {
    const match = range.match(/^bytes=(\d*)-(\d*)$/);

    if (!match) {
      headers.set("Content-Range", `bytes */${buffer.length}`);

      return new NextResponse(null, {
        status: 416,
        headers,
      });
    }

    const start = match[1] ? Number(match[1]) : 0;
    const requestedEnd = match[2]
      ? Number(match[2])
      : buffer.length - 1;

    if (
      !Number.isSafeInteger(start) ||
      !Number.isSafeInteger(requestedEnd) ||
      start < 0 ||
      start >= buffer.length ||
      requestedEnd < start
    ) {
      headers.set("Content-Range", `bytes */${buffer.length}`);

      return new NextResponse(null, {
        status: 416,
        headers,
      });
    }

    const end = Math.min(requestedEnd, buffer.length - 1);

    const partialBuffer = buffer.subarray(start, end + 1);
    const body = new Uint8Array(partialBuffer);

    headers.set(
      "Content-Range",
      `bytes ${start}-${end}/${buffer.length}`
    );
    headers.set("Content-Length", String(body.byteLength));

    return new NextResponse(body, {
      status: 206,
      headers,
    });
  }

  const body = new Uint8Array(buffer);

  headers.set("Content-Length", String(body.byteLength));

  return new NextResponse(body, {
    status: 200,
    headers,
  });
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
        { success: false, message: "ID ebook tidak valid." },
        { status: 400 }
      );
    }

    const ebook = await prisma.ebook.findUnique({
      where: { id: ebookId },
      select: { id: true, title: true, pdfUrl: true, isFree: true },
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

    const pdfReference = ebook.pdfUrl?.trim() || "";

    if (!pdfReference) {
      return NextResponse.json(
        {
          success: false,
          message: "File PDF ebook belum tersedia.",
        },
        { status: 404 }
      );
    }

    let buffer: Buffer;

    if (isExternalPdfUrl(pdfReference)) {
  const remoteResponse = await fetch(pdfReference, {
    method: "GET",
    cache: "no-store",
    signal: AbortSignal.timeout(30000),
  });

  if (!remoteResponse.ok) {
    return NextResponse.json(
      {
        success: false,
        message: "File PDF eksternal gagal diambil.",
      },
      { status: 502 }
    );
  }

  buffer = Buffer.from(await remoteResponse.arrayBuffer());
}
	else {
      if (!isSafeStoragePath(pdfReference)) {
        return NextResponse.json(
          {
            success: false,
            message: "Lokasi file PDF ebook tidak valid.",
          },
          { status: 400 }
        );
      }

      const { data, error } = await supabaseAdmin.storage
        .from(EBOOKS_BUCKET)
        .download(pdfReference);

      if (error || !data) {
        console.error("Gagal mengambil PDF dari Supabase:", error);

        return NextResponse.json(
          {
            success: false,
            message: "File PDF ebook tidak ditemukan di Supabase Storage.",
          },
          { status: 404 }
        );
      }

      buffer = Buffer.from(await data.arrayBuffer());
    }

    if (
      buffer.length < 5 ||
      buffer.subarray(0, 5).toString("ascii") !== "%PDF-"
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "File yang ditemukan bukan PDF yang valid.",
        },
        { status: 422 }
      );
    }

    return createPdfResponse(buffer, request, ebook.title);
  } catch (error) {
    console.error("Gagal menyajikan PDF ebook:", error);

    return NextResponse.json(
      {
        success: false,
        message: "PDF ebook gagal dibuka.",
      },
      { status: 500 }
    );
  }
}
