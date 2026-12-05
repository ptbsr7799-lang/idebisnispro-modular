import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/modules/database/server/prisma";
import { SESSION_COOKIE, verifySessionToken } from "@/modules/authentication/server/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const POSITIONS = [
  "SUPER_ADMIN",
  "OPERATIONS",
  "FINANCE",
  "PRODUCTS",
  "MARKETING",
  "CUSTOMER_SERVICE",
] as const;

async function getSuperAdmin(request: NextRequest) {
  const session = verifySessionToken(
    request.cookies.get(SESSION_COOKIE)?.value
  );
  if (!session) return null;

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { id: true, role: true, adminPosition: true },
  });

  if (
    !user ||
    user.role !== "ADMIN" ||
    user.adminPosition !== "SUPER_ADMIN"
  ) {
    return null;
  }

  return user;
}

export async function GET(request: NextRequest) {
  const actor = await getSuperAdmin(request);
  if (!actor) {
    return NextResponse.json(
      { success: false, message: "Pengaturan jabatan hanya dapat diakses Super Admin." },
      { status: 403 }
    );
  }

  try {
    const admins = await prisma.user.findMany({
      where: { role: "ADMIN" },
      select: {
        id: true,
        name: true,
        email: true,
        adminPosition: true,
        createdAt: true,
      },
      orderBy: [{ adminPosition: "asc" }, { name: "asc" }],
    });

    return NextResponse.json({
      success: true,
      data: admins.map((admin) => ({
        ...admin,
        adminPosition: admin.adminPosition ?? "SUPER_ADMIN",
      })),
    });
  } catch (error) {
    console.error("Admin positions GET error:", error);
    return NextResponse.json(
      { success: false, message: "Daftar Admin gagal dimuat." },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
  const actor = await getSuperAdmin(request);
  if (!actor) {
    return NextResponse.json(
      { success: false, message: "Pengaturan jabatan hanya dapat diakses Super Admin." },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const userId = typeof body.userId === "string" ? body.userId.trim() : "";
    const position =
      typeof body.position === "string" ? body.position : "";

    if (!userId || !POSITIONS.includes(position as (typeof POSITIONS)[number])) {
      return NextResponse.json(
        { success: false, message: "Admin atau jabatan yang dipilih tidak valid." },
        { status: 400 }
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      // Serialize position changes so the last Super Admin cannot be removed.
      await tx.$queryRaw`SELECT "id" FROM "User" WHERE "role" = 'ADMIN' FOR UPDATE`;

      const target = await tx.user.findUnique({
        where: { id: userId },
        select: { id: true, role: true, adminPosition: true },
      });

      if (!target || target.role !== "ADMIN") {
        return { error: "NOT_ADMIN" as const };
      }

      if (
        target.adminPosition === "SUPER_ADMIN" &&
        position !== "SUPER_ADMIN"
      ) {
        const superAdminCount = await tx.user.count({
          where: { role: "ADMIN", adminPosition: "SUPER_ADMIN" },
        });

        if (superAdminCount <= 1) {
          return { error: "LAST_SUPER_ADMIN" as const };
        }
      }

      const admin = await tx.user.update({
        where: { id: userId },
        data: { adminPosition: position as (typeof POSITIONS)[number] },
        select: {
          id: true,
          name: true,
          email: true,
          adminPosition: true,
          createdAt: true,
        },
      });

      return { admin };
    });

    if ("error" in updated) {
      return NextResponse.json(
        {
          success: false,
          message:
            updated.error === "LAST_SUPER_ADMIN"
              ? "Minimal harus ada satu Super Admin yang memiliki akses penuh."
              : "Akun yang dipilih bukan Admin.",
        },
        { status: 409 }
      );
    }

    return NextResponse.json({
      success: true,
      data: updated.admin,
      message: "Jabatan Admin berhasil diperbarui.",
    });
  } catch (error) {
    console.error("Admin positions PUT error:", error);
    return NextResponse.json(
      { success: false, message: "Jabatan Admin gagal diperbarui." },
      { status: 500 }
    );
  }
}
