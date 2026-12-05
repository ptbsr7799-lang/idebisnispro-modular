import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { prisma } from "@/modules/database/server/prisma";
import { SESSION_COOKIE, verifySessionToken } from "@/modules/authentication/server/auth";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const TOOL_KEY = "tools-bisnis-pitch-deck";
function fail(message: string, status: number) { return NextResponse.json({ success: false, message }, { status }); }
async function member(request: NextRequest) {
 const session=verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value);
 if(!session)return {error:fail("Silakan login terlebih dahulu.",401)};
 const user=await prisma.user.findUnique({where:{id:session.userId},select:{id:true,role:true}});
 if(!user||user.role!=="USER")return {error:fail("Akun anggota tidak ditemukan.",401)};
 const entitlement=await prisma.userFeatureEntitlement.findUnique({where:{userId_featureKey:{userId:user.id,featureKey:TOOL_KEY}},select:{id:true}});
 if(!entitlement)return {error:fail("Anda belum memiliki hak akses Template Pitch Deck Investor. Silakan hubungi Admin.",403)};
 return {user};
}
const select={id:true,title:true,inputData:true,resultData:true,createdAt:true,updatedAt:true} as const;
export async function GET(request:NextRequest){try{const access=await member(request);if("error"in access)return access.error;const data=await prisma.businessToolWorkspace.findMany({where:{userId:access.user.id,toolKey:TOOL_KEY},orderBy:{updatedAt:"desc"},take:100,select});return NextResponse.json({success:true,data})}catch(error){console.error("Gagal memuat pitch deck:",error);return fail("Pitch deck gagal dimuat.",500)}}
export async function POST(request:NextRequest){try{const access=await member(request);if("error"in access)return access.error;const body=await request.json().catch(()=>null);const title=typeof body?.title==="string"?body.title.trim().slice(0,140):"";const templateId=typeof body?.templateId==="string"?body.templateId.trim().slice(0,80):"";const content=typeof body?.content==="string"?body.content.trim().slice(0,40000):"";const id=typeof body?.id==="string"?body.id.trim():"";if(!title||!templateId||content.length<50)return fail("Nama presentasi dan isi pitch deck wajib dilengkapi.",400);const dataFields={title,inputData:{templateId},resultData:{content}};if(id){const existing=await prisma.businessToolWorkspace.findFirst({where:{id,userId:access.user.id,toolKey:TOOL_KEY},select:{id:true}});if(!existing)return fail("Pitch deck tidak ditemukan.",404);const data=await prisma.businessToolWorkspace.update({where:{id},data:dataFields,select});return NextResponse.json({success:true,message:"Pitch deck berhasil diperbarui.",data})}const data=await prisma.businessToolWorkspace.create({data:{id:randomUUID(),userId:access.user.id,toolKey:TOOL_KEY,...dataFields},select});return NextResponse.json({success:true,message:"Pitch deck berhasil disimpan.",data},{status:201})}catch(error){console.error("Gagal menyimpan pitch deck:",error);return fail("Pitch deck gagal disimpan.",500)}}
export async function DELETE(request:NextRequest){try{const access=await member(request);if("error"in access)return access.error;const body=await request.json().catch(()=>null);const id=typeof body?.id==="string"?body.id.trim():"";if(!id)return fail("ID presentasi tidak valid.",400);const deleted=await prisma.businessToolWorkspace.deleteMany({where:{id,userId:access.user.id,toolKey:TOOL_KEY}});if(!deleted.count)return fail("Pitch deck tidak ditemukan.",404);return NextResponse.json({success:true,message:"Pitch deck berhasil dihapus."})}catch(error){console.error("Gagal menghapus pitch deck:",error);return fail("Pitch deck gagal dihapus.",500)}}
