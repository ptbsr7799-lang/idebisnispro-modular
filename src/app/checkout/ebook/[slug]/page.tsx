
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import CheckoutForm from "./CheckoutForm";

export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{ slug: string }>;
};

export const metadata: Metadata = {
  title: "Checkout Ebook | IdeBisnisPro",
  robots: {
    index: false,
    follow: false,
  },
};

export default async function EbookCheckoutPage({
  params,
}: PageProps) {
  const { slug } = await params;

  const ebook = await prisma.ebook.findUnique({
    where: { slug },
    select: {
      id: true,
      title: true,
      slug: true,
      description: true,
      coverUrl: true,
      price: true,
      discountPrice: true,
      isFree: true,
    },
  });

  if (!ebook) {
    notFound();
  }

  const price = Number(ebook.price || 0);

  const discountPrice =
    ebook.discountPrice == null
      ? null
      : Number(ebook.discountPrice);

  const hasDiscount =
    discountPrice !== null &&
    discountPrice > 0 &&
    discountPrice < price;

  const finalPrice = ebook.isFree
    ? 0
    : hasDiscount
      ? discountPrice
      : price;

  return (
    <CheckoutForm
      ebook={{
        id: ebook.id,
        title: ebook.title,
        slug: ebook.slug,
        description: ebook.description || "",
        coverUrl: ebook.coverUrl,
        price,
        discountPrice,
        finalPrice,
        isFree: ebook.isFree,
      }}
    />
  );
}
