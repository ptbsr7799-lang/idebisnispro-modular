import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { prisma } from "@/modules/database/server/prisma";
import { SESSION_COOKIE, verifySessionToken } from "@/modules/authentication/server/auth";
import { supabaseAdmin, IMAGES_BUCKET } from "@/modules/database/server/supabase-admin";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type RouteContext = { params: Promise<{ purchaseId: string }> };
const MAX_FILE_SIZE = 5 * 1024 * 1024;
export async function POST(request: NextRequest, context: RouteContext) {
 let uploadedPath: string | null = null;
 try {
  const session=verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value);
  if(!session)return NextResponse.json({success:false,message:"Silakan login terlebih dahulu."},{status:401});
  const member=await prisma.user.findUnique({where:{id:session.userId},select:{id:true,role:true}});
  if(member?.role!=="USER")return NextResponse.json({success:false,message:"Akses khusus anggota."},{status:403});
  const {purchaseId}=await context.params;
  const purchase=await prisma.pointPurchase.findFirst({where:{id:purchaseId,userId:member.id}});
  if(!purchase)return NextResponse.json({success:false,message:"Pesanan poin tidak ditemukan."},{status:404});
  if(purchase.status!=="PENDING")return NextResponse.json({success:false,message:"Status pembelian poin tidak menerima bukti pembayaran."},{status:409});
  if(purchase.midtransToken||purchase.midtransRedirectUrl||purchase.midtransRequestLockedAt)return NextResponse.json({success:false,message:"Transaksi Midtrans sudah dibuat atau sedang diproses. QRIS manual tidak dapat diaktifkan untuk pembelian ini."},{status:409});
  const form=await request.formData();const file=form.get("proof");
  if(!(file instanceof File))return NextResponse.json({success:false,message:"Pilih bukti pembayaran terlebih dahulu."},{status:400});
  const extByType:Record<string,string>={"image/jpeg":"jpg","image/png":"png","image/webp":"webp"};const ext=extByType[file.type];
  if(!ext||file.size<=0||file.size>MAX_FILE_SIZE)return NextResponse.json({success:false,message:"Bukti harus JPG, PNG, atau WebP maksimal 5 MB."},{status:400});
  uploadedPath=`payment-proofs/points/${member.id}/${purchase.id}-${randomUUID()}.${ext}`;
  const {error}=await supabaseAdmin.storage.from(IMAGES_BUCKET).upload(uploadedPath,Buffer.from(await file.arrayBuffer()),{contentType:file.type,cacheControl:"3600",upsert:false});
  if(error)throw error;
  const {data}=supabaseAdmin.storage.from(IMAGES_BUCKET).getPublicUrl(uploadedPath);
  const updated=await prisma.pointPurchase.updateMany({where:{id:purchase.id,userId:member.id,status:"PENDING",OR:[{paymentMethod:"MANUAL_QRIS"},{paymentMethod:"MIDTRANS"},{paymentMethod:null}],midtransToken:null,midtransRedirectUrl:null,midtransRequestLockedAt:null},data:{paymentMethod:"MANUAL_QRIS",proofUrl:data.publicUrl,paymentReference:"QRIS_MANUAL",rejectionReason:null}});
  if(updated.count!==1){await supabaseAdmin.storage.from(IMAGES_BUCKET).remove([uploadedPath]);return NextResponse.json({success:false,message:"Metode pembayaran berubah atau transaksi sedang diproses. Muat ulang status pembelian."},{status:409});}
  const settings=await prisma.aISettings.findUnique({where:{id:"default"},select:{qrisImageUrl:true}});
  return NextResponse.json({success:true,message:"Bukti pembayaran berhasil dikirim. Pembelian poin menunggu verifikasi admin.",data:{proofUrl:data.publicUrl,qrisImageUrl:settings?.qrisImageUrl||null,status:"PENDING",paymentMethod:"MANUAL_QRIS"}});
 }catch(error){if(uploadedPath)await supabaseAdmin.storage.from(IMAGES_BUCKET).remove([uploadedPath]).catch(()=>undefined);console.error("Gagal mengunggah bukti QRIS poin:",error);return NextResponse.json({success:false,message:"Bukti pembayaran gagal diunggah. Silakan coba kembali."},{status:500});}
}
