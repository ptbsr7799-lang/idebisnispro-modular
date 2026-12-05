import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/modules/database/server/prisma";
import { SESSION_COOKIE, verifySessionToken } from "@/modules/authentication/server/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const session = await verifySessionToken(
      request.cookies.get(SESSION_COOKIE)?.value
    );

    if (!session) {
      return NextResponse.json(
        { success: false, message: "Silakan login terlebih dahulu." },
        { status: 401 }
      );
    }

    const admin = await prisma.user.findUnique({
      where: { id: session.userId },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
      },
    });

    if (!admin || admin.role !== "ADMIN") {
      return NextResponse.json(
        { success: false, message: "Akses khusus admin." },
        { status: 403 }
      );
    }

    const orders = await prisma.order.findMany({
      orderBy: { createdAt: "desc" },
      take: 100,
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            memberStatus: true,
          },
        },
        agentContract: {
          include: {
            paymentOrder: {
              select: {
                id: true,
                status: true,
              },
            },
          },
        },
      },
    });

    const data = orders.map((order) => ({
      ...order,
      voucherCode: order.personalBonusVoucherCode ?? order.voucherCode,
      orderType: order.agentContract ? "AGENT_PACKAGE" : "EBOOK",
      package: order.agentContract
        ? {
            level: order.agentContract.packageLevel,
            price: order.agentContract.contractPrice,
            quota: order.agentContract.quotaGranted,
            status: order.agentContract.status,
            startAt: order.agentContract.startAt,
            endAt: order.agentContract.endAt,
          }
        : null,
    }));

    return NextResponse.json({
      success: true,
      admin: {
        name: admin.name,
        email: admin.email,
      },
      data,
    });
  } catch (error) {
    console.error("Gagal memuat order admin:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Gagal memuat daftar order.",
      },
      { status: 500 }
    );
  }
}