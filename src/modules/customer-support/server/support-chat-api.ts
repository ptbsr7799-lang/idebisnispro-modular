import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { prisma } from "@/modules/database/server/prisma";
import { SESSION_COOKIE, verifySessionToken } from "@/modules/authentication/server/auth";
import { answerFromKnowledge } from "@/modules/customer-support/server/chat-ai";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const WHATSAPP_NUMBER = "6285163617149";

function normalize(value: string) {
  return value.toLocaleLowerCase("id-ID").replace(/\s+/g, " ").trim();
}
function isExplicitCsRequest(message: string) {
  const value = normalize(message);
  return /(hubungi cs|hubungi customer service|bicara dengan cs|bicara dengan customer service|chat cs|petugas manusia|admin manusia|live cs|minta (?:bantuan )?(?:cs|petugas)|ingin (?:bicara|berbicara|chat) dengan (?:cs|customer service|petugas))/.test(value);
}

function handoffReason(message: string) {
  const value = normalize(message);
  if (/(hubungi cs|hubungi customer service|bicara dengan cs|bicara dengan customer service|chat cs|petugas manusia|admin manusia|live cs|minta (?:bantuan )?(?:cs|petugas)|ingin (?:bicara|berbicara|chat) dengan (?:cs|customer service|petugas))/.test(value)) {
    return "Pengguna meminta berbicara dengan Customer Service.";
  }
  if (/(sudah|telah) (?:membayar|bayar|transfer).{0,80}(?:belum (?:masuk|muncul|berubah|terverifikasi|diverifikasi|diterima)|tidak (?:masuk|muncul|berubah)|gagal|pending|ditolak)|dana (?:sudah )?terdebit|pembayaran (?:saya )?(?:gagal|berhasil tapi|sudah dilakukan tapi)|status (?:pembayaran|pesanan) (?:tidak berubah|masih pending|belum berubah)|belum (?:diverifikasi|terverifikasi)|bukti (?:pembayaran|transfer) (?:ditolak|belum diperiksa)|refund|pengembalian dana|poin (?:saya )?belum masuk|ebook (?:saya )?belum masuk|produk (?:saya )?belum masuk|pesanan (?:saya )?(?:hilang|tidak ditemukan)/.test(value)) {
    return "Masalah transaksi, verifikasi pembayaran, pengiriman produk/poin, atau pengembalian dana memerlukan pemeriksaan petugas.";
  }
  if (/(akun (saya )?(diretas|dibajak|diambil alih)|akun terkunci|ada transaksi tidak dikenal|penipuan|keluhan serius|komplain)/.test(value)) {
    return "Kendala keamanan akun atau keluhan khusus memerlukan bantuan petugas.";
  }
  return "";
}

async function currentUser(request: NextRequest) {
  const session = verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value);
  if (!session) return null;
  const user = await prisma.user.findUnique({ where: { id: session.userId }, select: { id: true, role: true, name: true, email: true, phone: true } });
  return user?.role === "USER" || user?.role === "ADMIN" ? user : null;
}

function whatsappUrl(reason: string, conversationId: string, lastMessage: string) {
  const text = [
    "Halo Customer Service IdeBisnisPro, saya membutuhkan bantuan.",
    "Alasan: " + reason,
    ...(conversationId ? ["ID percakapan: " + conversationId] : []),
    "Pesan: " + lastMessage.slice(0, 500),
    "Mohon bantu periksa. Terima kasih.",
  ].join("\n");
  return "https://wa.me/" + WHATSAPP_NUMBER + "?text=" + encodeURIComponent(text);
}

export async function GET(request: NextRequest) {
  try {
    const visitorId = (request.nextUrl.searchParams.get("visitorId") || "").slice(0, 100);
    const conversationId = (request.nextUrl.searchParams.get("conversationId") || "").slice(0, 100);
    if (!visitorId || !conversationId) {
      return NextResponse.json({ success: true, conversation: null, messages: [] });
    }
    const user = await currentUser(request);
    const conversation = await prisma.supportConversation.findFirst({
      where: { id: conversationId, OR: [{ visitorId }, ...(user ? [{ userId: user.id }] : [])] },
      select: {
        id: true, status: true, handoffReason: true,
        messages: { orderBy: { createdAt: "asc" }, take: 80, select: { id: true, sender: true, content: true, createdAt: true } },
      },
    });
    if (!conversation) return NextResponse.json({ success: true, conversation: null, messages: [] });
    return NextResponse.json({ success: true, conversation: { id: conversation.id, status: conversation.status, handoffReason: conversation.handoffReason }, messages: conversation.messages });
  } catch (error) {
    console.error("Gagal memuat percakapan bantuan:", error);
    return NextResponse.json({ success: false, message: "Riwayat bantuan belum dapat dimuat." }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const visitorId = (request.nextUrl.searchParams.get("visitorId") || "").trim().slice(0, 100);
    const conversationId = (request.nextUrl.searchParams.get("conversationId") || "").trim().slice(0, 100);
    if (!/^[a-zA-Z0-9_-]{12,100}$/.test(visitorId) || !conversationId) {
      return NextResponse.json({ success: false, message: "Identitas percakapan tidak valid." }, { status: 400 });
    }
    const user = await currentUser(request);
    const conversation = await prisma.supportConversation.findFirst({
      where: { id: conversationId, OR: [{ visitorId }, ...(user ? [{ userId: user.id }] : [])] },
      select: { id: true, handoffReason: true },
    });
    if (!conversation) return NextResponse.json({ success: true, deleted: false });
    // Arsip permintaan CS yang eksplisit tidak boleh dihapus oleh tombol Chat Baru.
    if (conversation.handoffReason?.startsWith("Pengguna meminta berbicara dengan Customer Service")) {
      return NextResponse.json({ success: true, deleted: false, preservedForCustomerService: true });
    }
    await prisma.supportConversation.delete({ where: { id: conversation.id } });
    return NextResponse.json({ success: true, deleted: true });
  } catch (error) {
    console.error("Gagal menghapus percakapan chatbot:", error);
    return NextResponse.json({ success: false, message: "Percakapan lama belum dapat dihapus." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json() as Record<string, unknown>;
    const visitorId = typeof body.visitorId === "string" ? body.visitorId.trim().slice(0, 100) : "";
    const message = typeof body.message === "string" ? body.message.trim().slice(0, 2000) : "";
    const conversationId = typeof body.conversationId === "string" ? body.conversationId.trim().slice(0, 100) : "";
    if (!/^[a-zA-Z0-9_-]{12,100}$/.test(visitorId) || message.length < 2) {
      return NextResponse.json({ success: false, message: "Pesan atau identitas percakapan tidak valid." }, { status: 400 });
    }

    const user = await currentUser(request);
    let conversation = conversationId ? await prisma.supportConversation.findFirst({
      where: { id: conversationId, OR: [{ visitorId }, ...(user ? [{ userId: user.id }] : [])] },
    }) : null;
    if (conversationId && !conversation) return NextResponse.json({ success: false, message: "Percakapan tidak ditemukan. Silakan tekan Chat Baru." }, { status: 404 });
    if (conversation?.status === "RESOLVED") return NextResponse.json({ success: false, message: "Percakapan ini sudah ditutup. Tekan Chat Baru untuk bantuan berikutnya." }, { status: 409 });

    const reason = handoffReason(message);
    const saveForCustomerService = Boolean(reason && isExplicitCsRequest(message));
    let answer = "";
    let handoffUrl: string | null = null;
    let matchedArticleIds: string[] = [];
    let aiUsed = false;

    // FAQ biasa tidak disimpan. Database hanya mencatat percakapan yang dieskalasikan ke CS.
    if (saveForCustomerService && !conversation) {
      conversation = await prisma.supportConversation.create({
        data: {
          id: randomUUID(), visitorId, userId: user?.id || null,
          visitorName: typeof body.name === "string" ? body.name.trim().slice(0, 100) : user?.name || null,
          visitorEmail: typeof body.email === "string" ? body.email.trim().slice(0, 160) : user?.email || null,
          visitorPhone: typeof body.phone === "string" ? body.phone.trim().slice(0, 40) : user?.phone || null,
          status: "WAITING_CS", handoffReason: reason,
        },
      });
    }

    if (conversation) await prisma.supportConversationMessage.create({ data: { id: randomUUID(), conversationId: conversation.id, sender: "VISITOR", content: message } });

    if (reason) {
      answer = "Saya akan arahkan Anda ke Customer Service agar petugas dapat memeriksa masalah ini secara langsung. Tekan tombol Hubungi Customer Service di bawah. Sertakan nomor pesanan atau bukti yang relevan melalui kanal resmi, tetapi jangan pernah mengirimkan PIN, OTP, atau kata sandi.";
      if (conversation) {
        handoffUrl = whatsappUrl(reason, conversation.id, message);
        await prisma.supportConversation.update({ where: { id: conversation.id }, data: { status: "WAITING_CS", handoffReason: reason, lastMessageAt: new Date() } });
      } else {
        handoffUrl = whatsappUrl(reason, "", message);
      }
    } else {
      const articles = await prisma.supportKnowledgeArticle.findMany({
        where: { isPublished: true }, orderBy: [{ sortOrder: "asc" }, { updatedAt: "desc" }], take: 200,
        select: { id: true, category: true, question: true, answer: true, keywords: true },
      });
      const result = await answerFromKnowledge(message, articles);
      answer = result.answer; matchedArticleIds = result.matchedArticleIds; aiUsed = result.aiUsed;
      if (conversation) await prisma.supportConversation.update({ where: { id: conversation.id }, data: { lastMessageAt: new Date() } });
    }

    if (conversation) await prisma.supportConversationMessage.create({ data: { id: randomUUID(), conversationId: conversation.id, sender: "BOT", content: answer } });
    return NextResponse.json({ success: true, conversationId: conversation?.id || null, answer, handoffUrl, status: reason ? "WAITING_CS" : conversation ? conversation.status : "OPEN", aiUsed, matchedArticleIds });
  } catch (error) {
    console.error("Chatbot bantuan gagal memproses pesan:", error);
    return NextResponse.json({ success: false, message: "Maaf, layanan bantuan sedang mengalami kendala. Silakan coba kembali atau hubungi Customer Service." }, { status: 500 });
  }
}
