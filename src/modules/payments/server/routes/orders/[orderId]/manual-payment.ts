import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { prisma } from "@/modules/database/server/prisma";
import { SESSION_COOKIE, verifySessionToken } from "@/modules/authentication/server/auth";
import { supabaseAdmin, IMAGES_BUCKET } from "@/modules/database/server/supabase-admin";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type RouteContext = { params: Promise<{ orderId: string }> };
const MAX_FILE_SIZE = 5 * 1024 * 1024;
const QRIS_IMAGE = "https://oueeehmoihvdlijfhpdg.supabase.co/storage/v1/object/public/ptbsr-QR/ptbsr-qris.svg";
export async function POST(request: NextRequest, context: RouteContext) {
 let uploadedPath: string | null = null;
 try {
  const session = verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value);
  if (!session) return NextResponse.json({success:false,message:"Silakan login terlebih dahulu."},{status:401});
  const {orderId}=await context.params;
  const order=await prisma.order.findFirst({where:{id:orderId,userId:session.userId}});
  if(!order)return NextResponse.json({success:false,message:"Pesanan tidak ditemukan."},{status:404});
  if(!["PENDING_QRIS","WAITING_ADMIN_VERIFICATION"].includes(order.status))return NextResponse.json({success:false,message:"Status pesanan tidak menerima bukti pembayaran."},{status:409});
  if(order.midtransToken||order.midtransRedirectUrl||order.midtransRequestLockedAt)return NextResponse.json({success:false,message:"Transaksi Midtrans sudah dibuat atau sedang diproses. QRIS manual tidak dapat diaktifkan untuk pesanan ini."},{status:409});
  const form=await request.formData();const file=form.get("proof");
  if(!(file instanceof File))return NextResponse.json({success:false,message:"Pilih bukti pembayaran terlebih dahulu."},{status:400});
  const extByType:Record<string,string>={"image/jpeg":"jpg","image/png":"png","image/webp":"webp"};const ext=extByType[file.type];
  if(!ext||file.size<=0||file.size>MAX_FILE_SIZE)return NextResponse.json({success:false,message:"Bukti harus JPG, PNG, atau WebP maksimal 5 MB."},{status:400});
  uploadedPath=`payment-proofs/orders/${session.userId}/${order.id}-${randomUUID()}.${ext}`;
  const {error}=await supabaseAdmin.storage.from(IMAGES_BUCKET).upload(uploadedPath,Buffer.from(await file.arrayBuffer()),{contentType:file.type,cacheControl:"3600",upsert:false});
  if(error)throw error;
  const {data}=supabaseAdmin.storage.from(IMAGES_BUCKET).getPublicUrl(uploadedPath);
  const updated=await prisma.order.updateMany({where:{id:order.id,userId:session.userId,status:{in:["PENDING_QRIS","WAITING_ADMIN_VERIFICATION"]},OR:[{paymentMethod:"MANUAL_QRIS"},{paymentMethod:"MIDTRANS"},{paymentMethod:null}],midtransToken:null,midtransRedirectUrl:null,midtransRequestLockedAt:null},data:{paymentMethod:"MANUAL_QRIS",proofImageUrl:data.publicUrl,qrisImageUrl:order.qrisImageUrl||QRIS_IMAGE,status:"WAITING_ADMIN_VERIFICATION",notes:"Bukti pembayaran QRIS manual telah dikirim dan menunggu verifikasi admin."}});
  if(updated.count!==1){await supabaseAdmin.storage.from(IMAGES_BUCKET).remove([uploadedPath]);return NextResponse.json({success:false,message:"Metode pembayaran berubah atau transaksi sedang diproses. Muat ulang status pesanan."},{status:409});}
  return NextResponse.json({success:true,message:"Bukti pembayaran berhasil dikirim. Pesanan menunggu verifikasi admin.",data:{proofImageUrl:data.publicUrl,qrisImageUrl:order.qrisImageUrl||QRIS_IMAGE,status:"WAITING_ADMIN_VERIFICATION",paymentMethod:"MANUAL_QRIS"}});
 }catch(error){if(uploadedPath)await supabaseAdmin.storage.from(IMAGES_BUCKET).remove([uploadedPath]).catch(()=>undefined);console.error("Gagal mengunggah bukti QRIS order:",error);return NextResponse.json({success:false,message:"Bukti pembayaran gagal diunggah. Silakan coba kembali."},{status:500});}
}
