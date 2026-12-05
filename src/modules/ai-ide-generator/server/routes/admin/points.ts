import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { prisma } from "@/modules/database/server/prisma";
import { SESSION_COOKIE, verifySessionToken } from "@/modules/authentication/server/auth";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const DEFAULT_GEMINI_MODEL="gemini-3.8-flash";
function resolveGeminiModel(value?:string|null){return value?.trim() || DEFAULT_GEMINI_MODEL;}
async function admin(request:NextRequest){const s=verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value);if(!s)return null;const u=await prisma.user.findUnique({where:{id:s.userId},select:{id:true,role:true}});return u?.role==="ADMIN"?u:null;}
export async function GET(request:NextRequest){
 const a=await admin(request);if(!a)return NextResponse.json({success:false,message:"Akses khusus admin."},{status:403});
 try{const [settings,packages,purchases,activeProviders]=await Promise.all([prisma.aISettings.findUnique({where:{id:"default"}}),prisma.pointPackage.findMany({orderBy:{sortOrder:"asc"}}),prisma.pointPurchase.findMany({where:{status:"PENDING"},include:{user:{select:{name:true,email:true}}},orderBy:{createdAt:"asc"},take:100}),prisma.aIProviderConfig.count({where:{isActive:true}})]);return NextResponse.json({success:true,data:{settings:{...(settings??{id:"default",monthlyFreePoints:50,pointsPerAnalysis:10,provider:"GEMINI",model:DEFAULT_GEMINI_MODEL,isEnabled:true,headerEnabled:true,purchaseEnabled:true,qrisImageUrl:null}),model:resolveGeminiModel(settings?.model),aiConfigured:activeProviders>0||Boolean(process.env.GEMINI_API_KEY?.trim())},packages,purchases}});}catch(e){console.error(e);return NextResponse.json({success:false,message:"Data poin gagal dimuat."},{status:500});}
}
export async function PUT(request:NextRequest){
 const a=await admin(request);if(!a)return NextResponse.json({success:false,message:"Akses khusus admin."},{status:403});
 try{const b=await request.json();const monthly=Number(b.monthlyFreePoints),cost=Number(b.pointsPerAnalysis);if(!Number.isInteger(monthly)||monthly<0||monthly>10000||!Number.isInteger(cost)||cost<1||cost>10000)return NextResponse.json({success:false,message:"Nilai poin tidak valid."},{status:400});
 const model=typeof b.model==="string"?b.model.trim().slice(0,80) :DEFAULT_GEMINI_MODEL;if(!/^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,119}$/.test(model))return NextResponse.json({success:false,message:"ID model tidak valid."},{status:400});
 const data=await prisma.aISettings.upsert({where:{id:"default"},create:{id:"default",monthlyFreePoints:monthly,pointsPerAnalysis:cost,provider:"GEMINI",model,isEnabled:typeof b.isEnabled==="boolean"?b.isEnabled:true,headerEnabled:typeof b.headerEnabled==="boolean"?b.headerEnabled:true,purchaseEnabled:b.purchaseEnabled!==false,qrisImageUrl:typeof b.qrisImageUrl==="string"?b.qrisImageUrl.trim().slice(0,1000):null,updatedBy:a.id},update:{monthlyFreePoints:monthly,pointsPerAnalysis:cost,model,isEnabled:typeof b.isEnabled==="boolean"?b.isEnabled:undefined,headerEnabled:typeof b.headerEnabled==="boolean"?b.headerEnabled:undefined,purchaseEnabled:b.purchaseEnabled!==false,qrisImageUrl:typeof b.qrisImageUrl==="string"?b.qrisImageUrl.trim().slice(0,1000):null,updatedBy:a.id}});return NextResponse.json({success:true,data,message:"Pengaturan AI IdeBisnis Generator berhasil disimpan."});}catch(e){console.error(e);return NextResponse.json({success:false,message:"Pengaturan gagal disimpan."},{status:500});}
}
export async function PATCH(request:NextRequest){
 const a=await admin(request);if(!a)return NextResponse.json({success:false,message:"Akses khusus admin."},{status:403});
 try{const b=await request.json();const id=String(b.purchaseId||"");const action=String(b.action||"");if(!id||!["VERIFY","REJECT"].includes(action))return NextResponse.json({success:false,message:"Permintaan tidak valid."},{status:400});
 const result=await prisma.$transaction(async tx=>{
 const p=await tx.pointPurchase.findUnique({where:{id}});
 if(!p||p.status!=="PENDING"||p.paymentMethod==="MIDTRANS")return null;
 if(action==="REJECT"){
  const claimed=await tx.pointPurchase.updateMany({where:{id,status:"PENDING"},data:{status:"REJECTED",verifiedBy:a.id,verifiedAt:new Date(),rejectionReason:String(b.reason||"Pembayaran tidak valid.").slice(0,500)}});
  return claimed.count?{status:"REJECTED"}:null;
 }
 await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${p.userId} FOR UPDATE`;
 const claimed=await tx.pointPurchase.updateMany({where:{id,status:"PENDING"},data:{status:"PAID",verifiedBy:a.id,verifiedAt:new Date()}});
 if(!claimed.count)return null;
 const w=await tx.pointWallet.upsert({where:{userId:p.userId},create:{id:randomUUID(),userId:p.userId,purchasedBalance:p.points},update:{purchasedBalance:{increment:p.points}}});
 await tx.pointTransaction.create({data:{id:randomUUID(),userId:p.userId,walletId:w.id,type:"PURCHASE",bucket:"PURCHASED",delta:p.points,description:"Pembelian "+p.packageName,referenceId:p.id}});
 return {status:"PAID",points:p.points};
 });
 if(!result)return NextResponse.json({success:false,message:"Pesanan sudah diproses atau tidak ditemukan."},{status:409});
 return NextResponse.json({success:true,data:result});
 }catch(e){console.error(e);return NextResponse.json({success:false,message:"Verifikasi pembelian gagal."},{status:500});}
}
export async function POST(request:NextRequest){
 const a=await admin(request);if(!a)return NextResponse.json({success:false,message:"Akses khusus admin."},{status:403});
 try{const b=await request.json();
 if(b.action==="CREATE_PACKAGE"){
  const name=String(b.name||"").trim().slice(0,80), points=Number(b.points), price=Number(b.price);
  if(!name||!Number.isInteger(points)||points<1||points>100000||!Number.isInteger(price)||price<1)return NextResponse.json({success:false,message:"Nama, poin, atau harga paket tidak valid."},{status:400});
  const pack=await prisma.pointPackage.create({data:{id:randomUUID(),name,points,price,sortOrder:Number(b.sortOrder)||0}});
  return NextResponse.json({success:true,data:pack},{status:201});
 }
 const userId=String(b.userId||"");const points=Number(b.points);if(!userId||!Number.isInteger(points)||points<1||points>100000)return NextResponse.json({success:false,message:"Anggota atau jumlah poin tidak valid."},{status:400});
 const result=await prisma.$transaction(async tx=>{await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${userId} FOR UPDATE`;const w=await tx.pointWallet.upsert({where:{userId},create:{id:randomUUID(),userId,purchasedBalance:points},update:{purchasedBalance:{increment:points}}});await tx.pointTransaction.create({data:{id:randomUUID(),userId,walletId:w.id,type:"ADMIN_GRANT",bucket:"PURCHASED",delta:points,description:String(b.description||"Bonus poin dari Admin").slice(0,300)}});return w;});return NextResponse.json({success:true,data:result});}catch(e){console.error(e);return NextResponse.json({success:false,message:"Pemberian poin gagal."},{status:500});}
}
