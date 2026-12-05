import type { ReactNode } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function CustomerSupportLayout({ children }: { children: ReactNode }) {
  const cookieStore = await cookies();
  const session = verifySessionToken(cookieStore.get(SESSION_COOKIE)?.value);
  if (!session) redirect("/admin/login");
  const user = await prisma.user.findUnique({ where: { id: session.userId }, select: { role: true, adminPosition: true } });
  if (user?.role !== "ADMIN" || !["SUPER_ADMIN", "CUSTOMER_SERVICE"].includes(user.adminPosition || "")) redirect("/admin");
  return children;
}
