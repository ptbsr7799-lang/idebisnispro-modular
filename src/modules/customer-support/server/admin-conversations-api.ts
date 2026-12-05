import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/modules/database/server/prisma";
import { SESSION_COOKIE, verifySessionToken } from "@/modules/authentication/server/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function admin(request: NextRequest) {
  const session = verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value);
  if (!session) return null;
  const user = await prisma.user.findUnique({ where: { id: session.userId }, select: { id: true, role: true, adminPosition: true } });
  if (user?.role !== "ADMIN" || !["SUPER_ADMIN", "CUSTOMER_SERVICE"].includes(user.adminPosition || "")) return null;
  return user;
}

export async function GET(request: NextRequest) {
  if (!await admin(request)) return NextResponse.json({ success: false, message: "Akses khusus Admin Customer Service." }, { status: 403 });
  const status = request.nextUrl.searchParams.get("status") || "";
  const [conversations, total, waitingCs, resolved] = await Promise.all([
    prisma.supportConversation.findMany({
      where: {
        handoffReason: { startsWith: "Pengguna meminta berbicara dengan Customer Service" },
        ...(status && ["OPEN", "WAITING_CS", "WAITING_USER", "RESOLVED"].includes(status) ? { status: status as "OPEN" | "WAITING_CS" | "WAITING_USER" | "RESOLVED" } : {}),
      },
      orderBy: { lastMessageAt: "desc" }, take: 100,
      select: {
        id: true, visitorId: true, visitorName: true, visitorEmail: true, visitorPhone: true,
        status: true, handoffReason: true, lastMessageAt: true, createdAt: true,
        messages: { orderBy: { createdAt: "asc" }, take: 100, select: { id: true, sender: true, content: true, createdAt: true } },
      },
    }),
    prisma.supportConversation.count({ where: { handoffReason: { startsWith: "Pengguna meminta berbicara dengan Customer Service" } } }),
    prisma.supportConversation.count({ where: { status: "WAITING_CS", handoffReason: { startsWith: "Pengguna meminta berbicara dengan Customer Service" } } }),
    prisma.supportConversation.count({ where: { status: "RESOLVED", handoffReason: { startsWith: "Pengguna meminta berbicara dengan Customer Service" } } }),
  ]);
  return NextResponse.json({ success: true, conversations, summary: { total, waitingCs, resolved } });
}

export async function PATCH(request: NextRequest) {
  if (!await admin(request)) return NextResponse.json({ success: false, message: "Akses khusus Admin Customer Service." }, { status: 403 });
  try {
    const body = await request.json() as Record<string, unknown>;
    const id = typeof body.conversationId === "string" ? body.conversationId : "";
    const status = body.status;
    if (!id || !["OPEN", "WAITING_CS", "WAITING_USER", "RESOLVED"].includes(String(status))) {
      return NextResponse.json({ success: false, message: "Status percakapan tidak valid." }, { status: 400 });
    }
    await prisma.supportConversation.update({ where: { id }, data: { status: status as "OPEN" | "WAITING_CS" | "WAITING_USER" | "RESOLVED" } });
    return NextResponse.json({ success: true, message: "Status percakapan diperbarui." });
  } catch (error) {
    return NextResponse.json({ success: false, message: error instanceof Error ? error.message : "Status gagal diperbarui." }, { status: 400 });
  }
}
