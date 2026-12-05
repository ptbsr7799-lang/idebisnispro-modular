import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/modules/database/server/prisma";
import { SESSION_COOKIE, verifySessionToken } from "@/modules/authentication/server/auth";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const session = verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value);
  if (!session) {
    return NextResponse.json({ success: false, message: "Silakan login terlebih dahulu." }, { status: 401 });
  }

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { referralCode: true },
  });
  if (!user) {
    return NextResponse.json({ success: false, message: "Akun tidak ditemukan." }, { status: 404 });
  }

  const [assets, ebooks] = await Promise.all([
    prisma.marketingAsset.findMany({
      where: { isPublished: true },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
      select: { id: true, title: true, description: true, type: true, content: true, fileUrl: true, thumbnailUrl: true, createdAt: true },
    }),
    prisma.ebook.findMany({
      where: {
        categoryInfo: {
          is: {
            isActive: true,
            parent: { is: { isActive: true } },
          },
        },
      },
      select: {
        id: true, title: true, slug: true, description: true,
        price: true, discountPrice: true, category: true, coverUrl: true,
        isFree: true, productType: true,
        categoryInfo: { select: { name: true, parent: { select: { name: true } } } },
      },
      orderBy: [{ createdAt: "desc" }],
    }),
  ]);

  const referralLink = `${request.nextUrl.origin}/?ref=${encodeURIComponent(user.referralCode)}`;
  const data = assets.map((asset) => ({
    ...asset,
    content: asset.content?.replaceAll("{{referral_link}}", referralLink).replaceAll("{{referral_code}}", user.referralCode) ?? null,
    referralLink,
  }));

  const products = ebooks.map((ebook) => ({
    ...ebook,
    categoryLabel: [ebook.categoryInfo?.parent?.name, ebook.categoryInfo?.name].filter(Boolean).join(" / ") || ebook.category,
    productLink: `${request.nextUrl.origin}/ebook/${encodeURIComponent(ebook.slug)}?ref=${encodeURIComponent(user.referralCode)}`,
    referralLink,
  }));

  return NextResponse.json({ success: true, data, products });
}
