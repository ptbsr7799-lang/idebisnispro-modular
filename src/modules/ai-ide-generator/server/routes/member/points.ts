import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { prisma } from "@/modules/database/server/prisma";
import { SESSION_COOKIE, verifySessionToken } from "@/modules/authentication/server/auth";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function member(request: NextRequest) {
  const session = verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value);
  if (!session) return null;
  const user = await prisma.user.findUnique({ where: { id: session.userId }, select: { id: true, role: true } });
  return user?.role === "USER" ? user : null;
}
function period(now = new Date()) {
  const jakarta = new Date(now.getTime() + 7 * 60 * 60 * 1000);
  const year = jakarta.getUTCFullYear(), month = jakarta.getUTCMonth();
  return { key: year + "-" + String(month + 1).padStart(2, "0"), end: new Date(Date.UTC(year, month + 1, 1) - 7 * 60 * 60 * 1000) };
}
async function ensureWallet(userId: string) {
  const settings = await prisma.aISettings.findUnique({ where: { id: "default" } });
  const quota = Math.max(0, settings?.monthlyFreePoints ?? 50);
  const p = period();
  return prisma.$transaction(async tx => {
    await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${userId} FOR UPDATE`;
    let wallet = await tx.pointWallet.findUnique({ where: { userId } });
    if (!wallet) { wallet = await tx.pointWallet.create({ data: { id: randomUUID(), userId, freeBalance: quota, freePeriodKey: p.key, freeExpiresAt: p.end } }); if (quota > 0) await tx.pointTransaction.create({ data: { id: randomUUID(), userId, walletId: wallet.id, type: "MONTHLY_GRANT", bucket: "FREE", delta: quota, description: "Kuota poin gratis bulanan " + p.key, expiresAt: p.end } }); }
    else if (wallet.freePeriodKey !== p.key) {
      const expired = wallet.freeBalance;
      wallet = await tx.pointWallet.update({ where: { id: wallet.id }, data: { freeBalance: quota, freePeriodKey: p.key, freeExpiresAt: p.end } });
      if (expired > 0) await tx.pointTransaction.create({ data: { id: randomUUID(), userId, walletId: wallet.id, type: "EXPIRED", bucket: "FREE", delta: -expired, description: "Poin gratis periode sebelumnya hangus pada akhir bulan." } });
      if (quota > 0) await tx.pointTransaction.create({ data: { id: randomUUID(), userId, walletId: wallet.id, type: "MONTHLY_GRANT", bucket: "FREE", delta: quota, description: "Kuota poin gratis bulanan " + p.key, expiresAt: p.end } });
    }
    return wallet;
  });
}
export async function GET(request: NextRequest) {
  const user = await member(request);
  if (!user) return NextResponse.json({ success:false, message:"Silakan login sebagai anggota." }, {status:401});
  try {
    const wallet = await ensureWallet(user.id);
    const [settings, packages, transactions, purchases] = await Promise.all([
      prisma.aISettings.findUnique({where:{id:"default"}}),
      prisma.pointPackage.findMany({where:{isActive:true},orderBy:{sortOrder:"asc"}}),
      prisma.pointTransaction.findMany({where:{userId:user.id},orderBy:{createdAt:"desc"},take:50}),
      prisma.pointPurchase.findMany({where:{userId:user.id},orderBy:{createdAt:"desc"},take:20})
    ]);
    return NextResponse.json({success:true,data:{wallet,settings:{pointsPerAnalysis:settings?.pointsPerAnalysis??10,purchaseEnabled:settings?.purchaseEnabled??true,qrisImageUrl:settings?.qrisImageUrl??null},packages,transactions,purchases}});
  } catch(e) { console.error(e); return NextResponse.json({success:false,message:"Dompet poin gagal dimuat."},{status:500}); }
}
export async function POST(request: NextRequest) {
  const user = await member(request);
  if (!user) return NextResponse.json({success:false,message:"Silakan login sebagai anggota."},{status:401});
  try {
    const body = await request.json();
    const settings = await prisma.aISettings.findUnique({where:{id:"default"}});
    if (settings?.purchaseEnabled === false) return NextResponse.json({success:false,message:"Pembelian poin sedang dinonaktifkan."},{status:403});
    const pack = await prisma.pointPackage.findFirst({where:{id:String(body.packageId||""),isActive:true}});
    if (!pack) return NextResponse.json({success:false,message:"Paket poin tidak tersedia."},{status:404});
    const paymentMethod = body.paymentMethod === "MANUAL_QRIS" ? "MANUAL_QRIS" : "MIDTRANS";
    const purchase = await prisma.pointPurchase.create({data:{id:"ptp_"+randomUUID(),userId:user.id,packageId:pack.id,packageName:pack.name,points:pack.points,amount:pack.price,paymentMethod,paymentReference:typeof body.paymentReference==="string"?body.paymentReference.trim().slice(0,120):null}});
    return NextResponse.json({success:true,message:"Pesanan poin dibuat. Lanjutkan pembayaran melalui Midtrans; saldo akan ditambahkan otomatis setelah pembayaran terverifikasi.",data:purchase},{status:201});
  } catch(e) { console.error(e); return NextResponse.json({success:false,message:"Pesanan poin gagal dibuat."},{status:500}); }
}
