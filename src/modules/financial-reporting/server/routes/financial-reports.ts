
import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/modules/database/server/prisma";
import { SESSION_COOKIE, verifySessionToken } from "@/modules/authentication/server/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TIME_ZONE = "Asia/Jakarta";

type Admin = {
  id: string;
  name: string;
  email: string;
};

type ExpenseInput = {
  year: number;
  month: number;
  title: string;
  category: string;
  amount: number;
  notes?: string | null;
};

function jakartaDateParts(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "numeric",
  }).formatToParts(date);

  return {
    year: Number(parts.find((item) => item.type === "year")?.value),
    month: Number(parts.find((item) => item.type === "month")?.value),
  };
}

// Membuat batas waktu bulan berdasarkan WIB, lalu dikonversi ke UTC.
function jakartaMonthStart(year: number, month: number) {
  return new Date(Date.UTC(year, month - 1, 1) - 7 * 60 * 60 * 1000);
}

function jakartaYearStart(year: number) {
  return jakartaMonthStart(year, 1);
}

function formatError(message: string, status: number) {
  return NextResponse.json(
    { success: false, message },
    { status }
  );
}

async function getAdmin(request: NextRequest): Promise<{
  admin: Admin | null;
  error: NextResponse | null;
}> {
  const token = request.cookies.get(SESSION_COOKIE)?.value;

  if (!token) {
    return {
      admin: null,
      error: formatError("Silakan login terlebih dahulu.", 401),
    };
  }

  const session = await verifySessionToken(token);

  if (!session?.userId) {
    return {
      admin: null,
      error: formatError("Sesi login tidak valid.", 401),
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
      admin: null,
      error: formatError("Akses khusus admin.", 403),
    };
  }

  return {
    admin: {
      id: admin.id,
      name: admin.name,
      email: admin.email,
    },
    error: null,
  };
}

function validateExpense(body: Record<string, unknown>) {
  const year = Number(body.year);
  const month = Number(body.month);
  const title = String(body.title ?? "").trim();
  const category = String(body.category ?? "").trim();
  const amount = Number(body.amount);
  const notes =
    body.notes == null ? null : String(body.notes).trim();

  if (
    !Number.isInteger(year) ||
    year < 2000 ||
    year > 2100
  ) {
    return { error: "Tahun pengeluaran tidak valid." };
  }

  if (
    !Number.isInteger(month) ||
    month < 1 ||
    month > 12
  ) {
    return { error: "Bulan pengeluaran tidak valid." };
  }

  if (!title || title.length > 120) {
    return {
      error: "Nama pengeluaran wajib diisi, maksimal 120 karakter.",
    };
  }

  if (!category || category.length > 80) {
    return {
      error: "Kategori wajib diisi, maksimal 80 karakter.",
    };
  }

  if (
    !Number.isSafeInteger(amount) ||
    amount <= 0
  ) {
    return {
      error: "Nominal pengeluaran harus berupa angka positif.",
    };
  }

  if (notes && notes.length > 1000) {
    return {
      error: "Catatan maksimal 1.000 karakter.",
    };
  }

  const data: ExpenseInput = {
    year,
    month,
    title,
    category,
    amount,
    notes,
  };

  return { data };
}

// GET: laporan bulanan dan ringkasan tahunan.
export async function GET(request: NextRequest) {
  try {
    const { admin, error } = await getAdmin(request);

    if (error || !admin) return error!;

    const params = request.nextUrl.searchParams;
    const current = jakartaDateParts();

    const year = Number(params.get("year") ?? current.year);
    const selectedMonth = Number(
      params.get("month") ?? current.month
    );

    if (
      !Number.isInteger(year) ||
      year < 2000 ||
      year > 2100 ||
      !Number.isInteger(selectedMonth) ||
      selectedMonth < 1 ||
      selectedMonth > 12
    ) {
      return formatError("Periode laporan tidak valid.", 400);
    }

    const yearStart = jakartaYearStart(year);
    const nextYearStart = jakartaYearStart(year + 1);

    // Ambil semua transaksi yang relevan.
    const [orders, commissions, paidWithdrawals, expenses] =
      await Promise.all([
        prisma.order.findMany({
          where: {
            status: "PAID",
            verifiedAt: {
              gte: yearStart,
              lt: nextYearStart,
            },
          },
          select: {
            totalAmount: true,
            verifiedAt: true,
          },
        }),

        // Semua komisi sampai akhir tahun diperlukan
        // untuk menghitung saldo komisi yang masih ditahan.
        prisma.commission.findMany({
          where: {
            createdAt: {
              lt: nextYearStart,
            },
          },
          select: {
            amount: true,
            createdAt: true,
          },
        }),

        prisma.withdrawal.findMany({
          where: {
            status: "PAID",
            paidAt: {
              not: null,
              lt: nextYearStart,
            },
          },
          select: {
            amount: true,
            paidAt: true,
          },
        }),

        prisma.monthlyOperatingExpense.findMany({
          where: { year },
          orderBy: [
            { month: "desc" },
            { createdAt: "desc" },
          ],
        }),
      ]);

    const months = Array.from({ length: 12 }, (_, index) => {
      const month = index + 1;
      const monthStart = jakartaMonthStart(year, month);
      const monthEnd = jakartaMonthStart(year, month + 1);

      const cashIn = orders
        .filter(
          (item) =>
            item.verifiedAt &&
            item.verifiedAt >= monthStart &&
            item.verifiedAt < monthEnd
        )
        .reduce((sum, item) => sum + item.totalAmount, 0);

      const commissionExpense = commissions
        .filter(
          (item) =>
            item.createdAt >= monthStart &&
            item.createdAt < monthEnd
        )
        .reduce((sum, item) => sum + item.amount, 0);

      const paidWithdrawal = paidWithdrawals
        .filter(
          (item) =>
            item.paidAt &&
            item.paidAt >= monthStart &&
            item.paidAt < monthEnd
        )
        .reduce((sum, item) => sum + item.amount, 0);

      const operatingExpenses = expenses.filter(
        (item) => item.month === month
      );

      const operatingExpenseTotal = operatingExpenses.reduce(
        (sum, item) => sum + item.amount,
        0
      );

      // Saldo komisi kumulatif sampai akhir bulan.
      const totalCommissionEarned = commissions
        .filter((item) => item.createdAt < monthEnd)
        .reduce((sum, item) => sum + item.amount, 0);

      const totalCommissionPaid = paidWithdrawals
        .filter(
          (item) => item.paidAt && item.paidAt < monthEnd
        )
        .reduce((sum, item) => sum + item.amount, 0);

      const outstandingCommission =
        totalCommissionEarned - totalCommissionPaid;

      const netProfit =
        cashIn - commissionExpense - operatingExpenseTotal;

      return {
        month,
        year,
        cashIn,
        commissionExpense,
        paidWithdrawal,
        totalCommissionEarned,
        totalCommissionPaid,
        outstandingCommission,
        operatingExpenseTotal,
        operatingExpenses,
        netProfit,
      };
    });

    const summary = months.find(
      (item) => item.month === selectedMonth
    )!;

    const annualSummary = months.reduce(
      (result, item) => ({
        cashIn: result.cashIn + item.cashIn,
        commissionExpense:
          result.commissionExpense + item.commissionExpense,
        paidWithdrawal:
          result.paidWithdrawal + item.paidWithdrawal,
        operatingExpenseTotal:
          result.operatingExpenseTotal +
          item.operatingExpenseTotal,
        netProfit: result.netProfit + item.netProfit,
      }),
      {
        cashIn: 0,
        commissionExpense: 0,
        paidWithdrawal: 0,
        operatingExpenseTotal: 0,
        netProfit: 0,
      }
    );

    const annualCommissionEarned = commissions.reduce(
      (sum, item) => sum + item.amount,
      0
    );

    const annualCommissionPaid = paidWithdrawals.reduce(
      (sum, item) => sum + item.amount,
      0
    );

    return NextResponse.json({
      success: true,
      data: {
        year,
        selectedMonth,
        summary,
        months,
        annualSummary: {
          ...annualSummary,
          totalCommissionEarned: annualCommissionEarned,
          totalCommissionPaid: annualCommissionPaid,
          outstandingCommission:
            annualCommissionEarned - annualCommissionPaid,
        },
      },
    });
  } catch (error) {
    console.error("[ADMIN_FINANCIAL_REPORT_GET]", error);

    return formatError(
      "Gagal mengambil laporan keuangan.",
      500
    );
  }
}

// POST: menambahkan biaya operasional.
export async function POST(request: NextRequest) {
  try {
    const { admin, error } = await getAdmin(request);

    if (error || !admin) return error!;

    const body = await request.json();
    const validation = validateExpense(body);

    if ("error" in validation) {
      return formatError(validation.error!, 400);
    }

    const expense = await prisma.monthlyOperatingExpense.create({
      data: {
        id: randomUUID(),
        ...validation.data!,
        createdBy: admin.id,
      },
    });

    return NextResponse.json({
      success: true,
      message: "Biaya operasional berhasil ditambahkan.",
      data: expense,
    });
  } catch (error) {
    console.error("[ADMIN_FINANCIAL_REPORT_POST]", error);

    return formatError(
      "Gagal menambahkan biaya operasional.",
      500
    );
  }
}

// PATCH: mengedit biaya operasional.
export async function PATCH(request: NextRequest) {
  try {
    const { admin, error } = await getAdmin(request);

    if (error || !admin) return error!;

    const body = await request.json();
    const id = String(body.id ?? "").trim();

    if (!id) {
      return formatError("ID biaya operasional wajib diisi.", 400);
    }

    const validation = validateExpense(body);

    if ("error" in validation) {
      return formatError(validation.error!, 400);
    }

    const existing = await prisma.monthlyOperatingExpense.findUnique({
      where: { id },
      select: { id: true },
    });

    if (!existing) {
      return formatError("Biaya operasional tidak ditemukan.", 404);
    }

    const expense = await prisma.monthlyOperatingExpense.update({
      where: { id },
      data: validation.data!,
    });

    return NextResponse.json({
      success: true,
      message: "Biaya operasional berhasil diperbarui.",
      data: expense,
    });
  } catch (error) {
    console.error("[ADMIN_FINANCIAL_REPORT_PATCH]", error);

    return formatError(
      "Gagal memperbarui biaya operasional.",
      500
    );
  }
}

// DELETE: menghapus biaya operasional.
export async function DELETE(request: NextRequest) {
  try {
    const { admin, error } = await getAdmin(request);

    if (error || !admin) return error!;

    const body = await request.json();
    const id = String(body.id ?? "").trim();

    if (!id) {
      return formatError("ID biaya operasional wajib diisi.", 400);
    }

    const existing = await prisma.monthlyOperatingExpense.findUnique({
      where: { id },
      select: { id: true },
    });

    if (!existing) {
      return formatError("Biaya operasional tidak ditemukan.", 404);
    }

    await prisma.monthlyOperatingExpense.delete({
      where: { id },
    });

    return NextResponse.json({
      success: true,
      message: "Biaya operasional berhasil dihapus.",
    });
  } catch (error) {
    console.error("[ADMIN_FINANCIAL_REPORT_DELETE]", error);

    return formatError(
      "Gagal menghapus biaya operasional.",
      500
    );
  }
}
