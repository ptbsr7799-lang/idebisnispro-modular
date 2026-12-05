import { NextRequest, NextResponse } from "next/server";
import { PROJECT_MODULES } from "@/modules/registry";

function matchesRoute(pathname: string, pattern: string): boolean {
  if (pattern.endsWith("/*")) return pathname.startsWith(pattern.slice(0, -1));
  return pathname === pattern;
}

const templateViewModules: Record<string, string> = {
  home: "public-site",
  dashboard: "member-dashboard",
  library: "member-library",
  ebook: "ebook",
  artikel: "content-publishing",
  berita: "news-publishing",
  forum: "community-forum",
  agen: "agent-referral",
  marketing: "marketing-kit",
  tools: "business-tools",
  "tools-bisnis": "business-tools",
  "ai-ide-generator": "ai-ide-generator",
};

export async function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const isApiRequest = pathname.startsWith("/api/");
  const queryView = pathname === "/template.html"
    ? request.nextUrl.searchParams.get("view") ?? "home"
    : "";

  const viewModuleId = templateViewModules[queryView];
  const viewModule = viewModuleId
    ? PROJECT_MODULES.find((projectModule) => projectModule.id === viewModuleId)
    : undefined;

  const routeMatches = PROJECT_MODULES.flatMap((projectModule) =>
    (isApiRequest ? projectModule.apiRoutes ?? [] : projectModule.pageRoutes ?? [])
      .map((pattern) => ({ projectModule, pattern }))
  )
    .filter(({ pattern }) => matchesRoute(pathname, pattern))
    .sort((a, b) => b.pattern.length - a.pattern.length);

  const matchedModules = new Map<string, (typeof PROJECT_MODULES)[number]>();
  if (viewModule) matchedModules.set(viewModule.id, viewModule);
  for (const match of routeMatches) matchedModules.set(match.projectModule.id, match.projectModule);
  const guardedModules = [...matchedModules.values()].filter(
    (projectModule) => projectModule.lifecycle === "modularized"
  );
  if (guardedModules.length === 0) return NextResponse.next();

  const supabaseUrl = process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceRoleKey) {
    // Modul yang sudah disahkan modular wajib gagal tertutup jika guard tidak tersedia.
    return isApiRequest
      ? NextResponse.json(
          { success: false, code: "MODULE_GUARD_UNAVAILABLE", message: "Pengaman status modul belum dikonfigurasi." },
          { status: 503 }
        )
      : NextResponse.redirect(new URL("/", request.url));
  }

  try {
    const endpoint = new URL("/rest/v1/ProjectModuleSetting", supabaseUrl);
    endpoint.searchParams.set("id", `in.(${guardedModules.map((projectModule) => projectModule.id).join(",")})`);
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

    // Modul modular tidak boleh dibuka sebelum tabel pengaturan tersedia.
    if (response.status === 404) {
      return isApiRequest
        ? NextResponse.json(
            { success: false, code: "MODULE_SETTINGS_NOT_READY", message: "Pengaturan modul belum tersedia." },
            { status: 503 }
          )
        : NextResponse.redirect(new URL("/", request.url));
    }
    if (!response.ok) {
      return isApiRequest
        ? NextResponse.json(
            { success: false, code: "MODULE_STATUS_UNAVAILABLE", message: "Status modul tidak dapat diverifikasi." },
            { status: 503 }
          )
        : NextResponse.redirect(new URL("/", request.url));
    }

    const rows = (await response.json()) as Array<{ id?: string; enabled?: boolean }>;
    const disabledModule = guardedModules.find((projectModule) =>
      rows.some((row) => row.id === projectModule.id && row.enabled === false)
    );
    if (disabledModule) {
      return isApiRequest
        ? NextResponse.json(
            { success: false, code: "MODULE_DISABLED", message: "Fitur ini sedang dinonaktifkan oleh administrator." },
            { status: 404 }
          )
        : NextResponse.redirect(new URL("/", request.url));
    }

    return NextResponse.next();
  } catch {
    return isApiRequest
      ? NextResponse.json(
          { success: false, code: "MODULE_STATUS_UNAVAILABLE", message: "Status modul tidak dapat diverifikasi." },
          { status: 503 }
        )
      : NextResponse.redirect(new URL("/", request.url));
  }
}

export const config = {
  matcher: [
    "/api/:path*",
    "/",
    "/template.html",
    "/pages/:path*",
    "/privacy-policy.html",
    "/terms.html",
    "/data-deletion.html",
    "/artikel",
    "/artikel/:path*",
    "/admin/articles",
    "/berita",
    "/berita/:path*",
    "/admin/news",
    "/forum",
    "/forum/:path*",
    "/admin/forum-moderation",
    "/admin/marketing-kit",
    "/admin/customer-support",
    "/admin/help-center",
    "/ebook",
    "/ebook/:path*",
    "/checkout/ebook",
    "/checkout/ebook/:path*",
    "/tools-bisnis",
    "/tools-bisnis/:path*",
    "/ai-ide-generator",
    "/agen",
    "/agen/:path*",
  ],
};
