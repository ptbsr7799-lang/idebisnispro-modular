import { NextRequest, NextResponse } from "next/server";
import { PROJECT_MODULES } from "@/modules/registry";
import { findDisabledModule, getGuardedModulesForRequest } from "@/modules/route-policy";

function unavailableRedirect(request: NextRequest, reason: string, moduleId?: string) {
  const destination = new URL("/module-unavailable", request.url);
  destination.searchParams.set("reason", reason);
  if (moduleId) destination.searchParams.set("module", moduleId);
  return NextResponse.redirect(destination);
}

const templateViewModules: Record<string, string> = {
  home: "public-site",
  dashboard: "member-dashboard",
  library: "member-library",
  ebook: "ebook",
  pdfviewer: "ebook-reader",
  artikel: "content-publishing",
  "artikel-detail": "content-publishing",
  berita: "news-publishing",
  "berita-detail": "news-publishing",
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

  const guardedModules = getGuardedModulesForRequest(
    pathname,
    queryView,
    isApiRequest,
    PROJECT_MODULES,
    templateViewModules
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
      : unavailableRedirect(request, "guard-unavailable");
  }

  try {
    const endpoint = new URL("/rest/v1/ProjectModuleSetting", supabaseUrl);
    endpoint.searchParams.set("id", `in.(${guardedModules.map((projectModule) => projectModule.id).join(",")})`);
    endpoint.searchParams.set("select", "id,enabled");
    endpoint.searchParams.set("enabled", "eq.false");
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
        : unavailableRedirect(request, "settings-not-ready");
    }
    if (!response.ok) {
      return isApiRequest
        ? NextResponse.json(
            { success: false, code: "MODULE_STATUS_UNAVAILABLE", message: "Status modul tidak dapat diverifikasi." },
            { status: 503 }
          )
        : unavailableRedirect(request, "status-unavailable");
    }

    const rows = (await response.json()) as Array<{ id?: string; enabled?: boolean }>;
    const disabledModule = findDisabledModule(guardedModules, rows);
    if (disabledModule) {
      return isApiRequest
        ? NextResponse.json(
            { success: false, code: "MODULE_DISABLED", message: "Fitur ini sedang dinonaktifkan oleh administrator." },
            { status: 404 }
          )
        : unavailableRedirect(request, "module-disabled", disabledModule.id);
    }

    return NextResponse.next();
  } catch {
    return isApiRequest
      ? NextResponse.json(
          { success: false, code: "MODULE_STATUS_UNAVAILABLE", message: "Status modul tidak dapat diverifikasi." },
          { status: 503 }
        )
      : unavailableRedirect(request, "status-unavailable");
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
    "/admin/ai-providers",
    "/ebook",
    "/ebook/:path*",
    "/checkout/ebook",
    "/checkout/ebook/:path*",
    "/tools-bisnis",
    "/tools-bisnis/:path*",
    "/ai-ide-generator",
    "/agen",
    "/agen/:path*",
    "/admin/database",
    "/admin/withdrawals",
    "/admin/ebooks",
    "/admin/ebook-categories",
    "/admin/ebook-reviews",
    "/admin/ebook-analytics",
    "/admin/bonus-settings",
    "/admin/yearly-royalty",
    "/admin/transactions",
    "/admin/points",
    "/admin/ai-ide-generator",
    "/admin/tools-business",
    "/admin/tools-business/lokasi-bisnis",
    "/admin",
    "/admin/struktur-proyek",
    "/admin/admin-positions",
    "/admin/autopilot",
    "/admin/content-filter",
    "/admin/financial-reports",
    "/admin/database/:path*",
    "/admin/login",
    "/reset-password",
  ],
};
