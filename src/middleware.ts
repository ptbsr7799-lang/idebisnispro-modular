import { NextRequest, NextResponse } from "next/server";
import { PROJECT_MODULES } from "@/modules/registry";

function matchesApiRoute(pathname: string, pattern: string): boolean {
  if (pattern.endsWith("/*")) {
    return pathname.startsWith(pattern.slice(0, -1));
  }
  return pathname === pattern;
}

export async function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const matchedModule = PROJECT_MODULES
    .flatMap((projectModule) =>
      (projectModule.apiRoutes ?? []).map((pattern) => ({ projectModule, pattern }))
    )
    .filter(({ pattern }) => matchesApiRoute(pathname, pattern))
    .sort((a, b) => b.pattern.length - a.pattern.length)[0]?.projectModule;

  if (!matchedModule) return NextResponse.next();

  const supabaseUrl = process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceRoleKey) {
    // Admin API tidak mengizinkan penonaktifan tanpa konfigurasi guard ini.
    return NextResponse.next();
  }

  try {
    const endpoint = new URL("/rest/v1/ProjectModuleSetting", supabaseUrl);
    endpoint.searchParams.set("id", `eq.${matchedModule.id}`);
    endpoint.searchParams.set("select", "enabled");
    endpoint.searchParams.set("limit", "1");

    const response = await fetch(endpoint, {
      method: "GET",
      headers: {
        apikey: serviceRoleKey,
        Authorization: `Bearer ${serviceRoleKey}`,
        Accept: "application/json",
      },
      cache: "no-store",
    });

    // Tabel belum ada berarti modul masih memakai default aktif.
    if (response.status === 404) return NextResponse.next();
    if (!response.ok) {
      return NextResponse.json(
        {
          success: false,
          code: "MODULE_STATUS_UNAVAILABLE",
          message: "Status modul tidak dapat diverifikasi.",
        },
        { status: 503 }
      );
    }

    const rows = (await response.json()) as Array<{ enabled?: boolean }>;
    if (rows[0]?.enabled === false) {
      return NextResponse.json(
        {
          success: false,
          code: "MODULE_DISABLED",
          message: "Fitur ini sedang dinonaktifkan oleh administrator.",
        },
        { status: 404 }
      );
    }

    return NextResponse.next();
  } catch {
    return NextResponse.json(
      {
        success: false,
        code: "MODULE_STATUS_UNAVAILABLE",
        message: "Status modul tidak dapat diverifikasi.",
      },
      { status: 503 }
    );
  }
}

export const config = {
  matcher: ["/api/:path*"],
};
