import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/auth";
import MarketingKitAdminClient from "./marketing-kit-admin-client";
export const dynamic = "force-dynamic";
export default async function MarketingKitAdminPage(){
 const store=await cookies(); const session=verifySessionToken(store.get(SESSION_COOKIE)?.value); if(!session)redirect("/admin/login");
 const user=await prisma.user.findUnique({where:{id:session.userId},select:{role:true}}); if(!user||user.role!=="ADMIN")redirect("/admin/login");
 return <MarketingKitAdminClient />;
}