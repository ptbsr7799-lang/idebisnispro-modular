
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [users, ebooks, articles, orders] =
      await Promise.all([
        prisma.user.count(),
        prisma.ebook.count(),
        prisma.article.count(),
        prisma.order.count(),
      ]);

    return NextResponse.json({
      success: true,
      message: "Next.js berhasil terhubung ke Supabase",
      data: {
        users,
        ebooks,
        articles,
        orders,
      },
    });
  } catch (error) {
    console.error("Database health check gagal:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Koneksi database gagal",
      },
      { status: 500 }
    );
  }
}
