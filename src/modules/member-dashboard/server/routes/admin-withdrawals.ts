
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/modules/database/server/prisma";
import { SESSION_COOKIE, verifySessionToken } from "@/modules/authentication/server/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function getAdmin(request: NextRequest) {
  const session = verifySessionToken(
    request.cookies.get(SESSION_COOKIE)?.value
  );

  if (!session) {
    return {
      response: NextResponse.json(
        {
          success: false,
          message: "Silakan login terlebih dahulu.",
        },
        { status: 401 }
      ),
    };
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
    return {
      response: NextResponse.json(
        {
          success: false,
          message: "Akses khusus admin.",
        },
        { status: 403 }
      ),
    };
  }

  return { admin };
}

export async function GET(request: NextRequest) {
  try {
    const access = await getAdmin(request);

    if ("response" in access) {
      return access.response;
    }

    const withdrawals = await prisma.withdrawal.findMany({
      orderBy: { createdAt: "desc" },
      take: 200,
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            memberStatus: true,
          },
        },
      },
    });

    return NextResponse.json({
      success: true,
      admin: {
        name: access.admin.name,
        email: access.admin.email,
      },
      data: withdrawals,
    });
  } catch (error) {
    console.error("Gagal memuat penarikan admin:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Gagal memuat daftar penarikan.",
      },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const access = await getAdmin(request);

    if ("response" in access) {
      return access.response;
    }

    const body = await request.json().catch(() => null);

    const id =
      typeof body?.id === "string" ? body.id.trim() : "";

    const action =
      typeof body?.action === "string"
        ? body.action.trim().toUpperCase()
        : "";

    const reason =
      typeof body?.reason === "string"
        ? body.reason.trim()
        : "";

    const allowedActions = [
      "APPROVE",
      "REJECT",
      "MARK_PAID",
    ];

    if (!id || !allowedActions.includes(action)) {
      return NextResponse.json(
        {
          success: false,
          message: "ID penarikan atau tindakan tidak valid.",
        },
        { status: 400 }
      );
    }

    if (action === "REJECT" && !reason) {
      return NextResponse.json(
        {
          success: false,
          message: "Alasan penolakan wajib diisi.",
        },
        { status: 400 }
      );
    }

    if (reason.length > 500) {
      return NextResponse.json(
        {
          success: false,
          message: "Alasan maksimal 500 karakter.",
        },
        { status: 400 }
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      const existing = await tx.withdrawal.findUnique({
        where: { id },
        select: {
          id: true,
          status: true,
        },
      });

      if (!existing) {
        return {
          error: "Pengajuan penarikan tidak ditemukan.",
          status: 404,
        };
      }

      let expectedStatus: string;
      let nextStatus: string;

      const now = new Date();

      let updateData: {
        status: string;
        processedBy: string;
        processedAt: Date;
        approvedBy?: string;
        approvedAt?: Date;
        paidBy?: string;
        paidAt?: Date;
        rejectedBy?: string;
        rejectedAt?: Date;
        notes?: string;
      };

      if (action === "APPROVE") {
        expectedStatus = "PENDING";
        nextStatus = "APPROVED";

        updateData = {
          status: nextStatus,
          approvedBy: access.admin.id,
          approvedAt: now,
          processedBy: access.admin.id,
          processedAt: now,
        };
      } else if (action === "REJECT") {
        expectedStatus = "PENDING";
        nextStatus = "REJECTED";

        updateData = {
          status: nextStatus,
          rejectedBy: access.admin.id,
          rejectedAt: now,
          processedBy: access.admin.id,
          processedAt: now,
          notes: reason,
        };
      } else {
        expectedStatus = "APPROVED";
        nextStatus = "PAID";

        updateData = {
          status: nextStatus,
          paidBy: access.admin.id,
          paidAt: now,
          processedBy: access.admin.id,
          processedAt: now,
        };
      }

      if (existing.status !== expectedStatus) {
        return {
          error:
            action === "MARK_PAID"
              ? "Penarikan harus berstatus APPROVED sebelum dikonfirmasi sebagai pembayaran."
              : "Pengajuan ini sudah diproses atau statusnya tidak sesuai.",
          status: 409,
        };
      }

      const updated = await tx.withdrawal.updateMany({
        where: {
          id,
          status: expectedStatus,
        },
        data: updateData,
      });

      if (updated.count !== 1) {
        return {
          error:
            "Status penarikan berubah. Muat ulang daftar dan periksa kembali.",
          status: 409,
        };
      }

      const withdrawal = await tx.withdrawal.findUnique({
        where: { id },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
        },
      });

      return { withdrawal };
    });

    if ("error" in result) {
      return NextResponse.json(
        {
          success: false,
          message: result.error,
        },
        { status: result.status }
      );
    }

    const messages: Record<string, string> = {
      APPROVE: "Pengajuan penarikan berhasil disetujui.",
      REJECT: "Pengajuan penarikan berhasil ditolak.",
      MARK_PAID: "Pembayaran penarikan berhasil dikonfirmasi.",
    };

    return NextResponse.json({
      success: true,
      message: messages[action],
      data: result.withdrawal,
    });
  } catch (error) {
    console.error("Gagal memproses penarikan admin:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Terjadi kesalahan saat memproses penarikan.",
      },
      { status: 500 }
    );
  }
}
