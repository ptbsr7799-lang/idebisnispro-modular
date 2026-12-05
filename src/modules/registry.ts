/**
 * IdeBisnisPro Module Registry
 *
 * Registry ini adalah katalog arsitektur dan sumber metadata modul.
 * Status "legacy-integrated" berarti fitur masih berjalan pada struktur lama
 * dan BELUM boleh dianggap aman untuk dihapus atau dinonaktifkan secara runtime.
 * Migrasi runtime dilakukan per modul setelah kontrak dan tesnya tersedia.
 */

export type ModuleLifecycle =
  | "legacy-integrated"
  | "modularized"
  | "planned";

export type ModuleTestStatus = "not-run" | "passed" | "failed";

export interface ModuleTest {
  id: string;
  name: string;
  kind: "unit" | "integration" | "security" | "regression" | "manual";
  required: boolean;
  status: ModuleTestStatus;
}

export interface ProjectModule {
  id: string;
  name: string;
  area: string;
  description: string;
  lifecycle: ModuleLifecycle;
  modularizationProgress: number;
  uiGuarded?: boolean;
  apiGuarded?: boolean;
  dataOwned?: boolean;
  disablePolicy?: "never" | "when-safe";
  entryPoints: string[];
  apiRoutes: string[];
  pageRoutes?: string[];
  dependencies: string[];
  tests: ModuleTest[];
}

const baselineTests = (prefix: string, names: string[]): ModuleTest[] =>
  names.map((name, index): ModuleTest => ({
    id: `${prefix}-${index + 1}`,
    name,
    kind: index === 0 ? "integration" : index === 1 ? "security" : "regression",
    required: true,
    status: "not-run",
  }));

export const PROJECT_MODULES: ProjectModule[] = [
  {
    id: "core-platform",
    name: "Core Platform",
    disablePolicy: "never",
    area: "Core",
    description: "Kontrak bersama, konfigurasi, logging, navigasi, dan integrasi lintas modul.",
    lifecycle: "legacy-integrated",
    dataOwned: true,
    apiGuarded: true,
    modularizationProgress: 55,
    entryPoints: ["prisma/schema.prisma", "prisma/migrations/20261205120000_project_module_settings/migration.sql", "src/app/api/public/project-modules/route.ts", "src/modules/core-platform/server/routes/public-project-modules.ts", "src/modules/core-platform/server/routes/index.ts", "src/app/layout.tsx", "src/app/globals.css", "src/modules/registry.ts", "src/modules/runtime.ts", "src/modules/runtime-policy.ts", "src/modules/removal-policy.ts", "src/modules/route-policy.ts", "src/modules/core-platform/server/index.ts", "src/modules/core-platform/server/runtime.ts", "src/modules/core-platform/server/runtime-policy.ts", "src/modules/core-platform/server/route-policy.ts", "src/modules/core-platform/server/removal-policy.ts", "src/middleware.ts", "public/js/module-runtime.js"],
    apiRoutes: ["/api/public/project-modules"],
    dependencies: ["database"],
    tests: baselineTests("core", ["Core boots and renders", "Shared boundaries and configuration", "Existing public routes regression"]),
  },
  {
    id: "authentication",
    name: "Autentikasi & Sesi",
    disablePolicy: "never",
    area: "Core",
    description: "Login, registrasi, sesi, OAuth, reset password, dan verifikasi email.",
    lifecycle: "legacy-integrated",
    apiGuarded: true,
    modularizationProgress: 75,
    entryPoints: ["src/lib/auth.ts", "public/js/modules/authentication.js", "src/modules/authentication/server/auth.ts", "src/modules/authentication/server/member-access.ts", "src/modules/authentication/server/mail.ts", "src/modules/authentication/server/oauth.ts", "src/modules/authentication/server/otp.ts", "src/modules/authentication/server/index.ts", "src/modules/authentication/server/routes/index.ts"],
    apiRoutes: ["/api/auth/*"],
    pageRoutes: ["/admin/login", "/reset-password"],
    dependencies: ["core-platform", "database"],
    tests: [
      { id: "auth-1", name: "Password hashing and verification", kind: "unit", required: true, status: "passed" },
      { id: "auth-2", name: "Signed session token integrity", kind: "security", required: true, status: "passed" },
      { id: "auth-3", name: "Login, registration, OTP, OAuth, and password reset integration", kind: "integration", required: true, status: "not-run" },
      { id: "auth-4", name: "Unauthenticated API access and role enforcement", kind: "security", required: true, status: "not-run" },
      { id: "auth-5", name: "Session expiry and authentication flow regression", kind: "regression", required: true, status: "not-run" },
    ],
  },
  {
    id: "database",
    name: "Database & Storage",
    disablePolicy: "never",
    area: "Core",
    description: "Prisma, PostgreSQL, Supabase Storage, dan kontrak akses data.",
    lifecycle: "legacy-integrated",
    apiGuarded: true,
    modularizationProgress: 25,
    entryPoints: ["prisma/schema.prisma", "src/lib/prisma.ts", "src/lib/supabase-admin.ts", "src/modules/database/server/index.ts", "src/modules/database/index.ts"],
    apiRoutes: ["/api/admin/database/*", "/api/health/db"],
    pageRoutes: ["/admin/database", "/admin/database/*"],
    dependencies: [],
    tests: [
      { id: "data-1", name: "Prisma and Supabase service-role server-only boundary", kind: "security", required: true, status: "passed" },
      { id: "data-2", name: "Database model owner and consumer mapping integrity", kind: "unit", required: true, status: "passed" },
      { id: "data-3", name: "Production database connection, migrations, backup, and restore compatibility", kind: "integration", required: true, status: "not-run" },
    ],
  },
  {
    id: "public-site",
    name: "Website Publik",
    area: "Public & Member",
    description: "Beranda, navigasi publik, halaman informasi, dan template HTML utama.",
    lifecycle: "modularized",
    uiGuarded: true,
    apiGuarded: true,
    dataOwned: true,
    modularizationProgress: 100,
    entryPoints: ["src/app/page.tsx", "public/template.html", "public/pages/home.html", "public/css/styles.css"],
    apiRoutes: [],
    pageRoutes: ["/", "/template.html", "/pages/*", "/privacy-policy.html", "/terms.html", "/data-deletion.html"],
    dependencies: ["core-platform"],
    tests: [
      { id: "public-1", name: "Homepage iframe and template shell contract", kind: "unit", required: true, status: "passed" },
      { id: "public-2", name: "Home view, static fragments, and legal page route guard", kind: "security", required: true, status: "passed" },
      { id: "public-3", name: "Category model ownership and dependent module policy", kind: "security", required: true, status: "passed" },
      { id: "public-4", name: "Public navigation and responsive layout regression", kind: "regression", required: true, status: "passed" },
    ],
  },
  {
    id: "member-dashboard",
    name: "Dashboard Member",
    area: "Public & Member",
    description: "Dashboard, profil, ringkasan akun, dan navigasi member.",
    lifecycle: "legacy-integrated",
    uiGuarded: true,
    apiGuarded: true,
    modularizationProgress: 70,
    entryPoints: ["public/pages/dashboard.html", "public/js/modules/member-dashboard.js", "src/modules/member-dashboard/server/index.ts", "src/modules/member-dashboard/server/routes/index.ts"],
    apiRoutes: ["/api/member/settings", "/api/member/stats", "/api/member/withdrawals", "/api/admin/withdrawals"],
    pageRoutes: ["/admin/withdrawals"],
    dependencies: ["authentication", "database", "public-site", "referral-policy"],
    tests: baselineTests("member", ["Member dashboard integration", "Member API authorization", "Member navigation regression"]),
  },
  {
    id: "member-library",
    name: "Perpustakaan Member",
    area: "Produk",
    description: "Klaim ebook gratis, daftar koleksi, favorit, penyembunyian, dan pemulihan koleksi member.",
    lifecycle: "legacy-integrated",
    uiGuarded: true,
    apiGuarded: true,
    modularizationProgress: 60,
    entryPoints: ["public/js/modules/member-library.js", "public/pages/dashboard.html", "src/modules/member-library/server/index.ts", "src/modules/member-library/server/routes/index.ts"],
    apiRoutes: ["/api/member/library/*", "/api/member/library"],
    pageRoutes: [],
    dependencies: ["authentication", "database", "ebook"],
    tests: baselineTests("member-library", [
      "Claim and library collection integration",
      "Library ownership and hidden/favorite authorization",
      "Reader launch and collection regression",
    ]),
  },
  {
    id: "ebook",
    name: "Ebook & Library",
    area: "Produk",
    description: "Katalog ebook, checkout, pembaca, koleksi, progress, ulasan, dan analitik.",
    lifecycle: "legacy-integrated",
    uiGuarded: true,
    apiGuarded: true,
    modularizationProgress: 80,
    entryPoints: ["public/js/modules/ebook-catalog.js", "public/pages/ebook.html", "src/app/ebook", "src/modules/ebook/server/index.ts", "src/modules/ebook/server/routes/index.ts"],
    apiRoutes: ["/api/ebooks/*", "/api/admin/ebooks/*", "/api/admin/ebook-analytics", "/api/admin/ebook-categories", "/api/admin/ebook-reviews", "/api/ebooks", "/api/admin/ebooks"],
    pageRoutes: ["/ebook", "/ebook/*", "/admin/ebooks", "/admin/ebook-categories", "/admin/ebook-reviews", "/admin/ebook-analytics"],
    dependencies: ["authentication", "database", "payments"],
    tests: baselineTests("ebook", ["Ebook purchase and library flow", "Entitlement authorization", "Reader and checkout regression"]),
  },
  {
    id: "ebook-reader",
    name: "Ebook Reader & Audio",
    area: "Produk",
    description: "Pembaca PDF/HTML, progres bacaan, dan text-to-audio yang mulai dipisahkan dari frontend legacy.",
    lifecycle: "legacy-integrated",
    uiGuarded: true,
    apiGuarded: true,
    modularizationProgress: 70,
    dataOwned: true,
    entryPoints: ["src/modules/ebook-reader/README.md", "public/js/modules/ebook-reader.js", "public/pages/pdfviewer.html", "public/pdfjs/pdf.min.mjs", "public/vendor/pdfjs/pdf.min.mjs"],
    apiRoutes: [],
    dependencies: ["authentication", "database", "ebook", "member-library"],
    tests: [
      { id: "reader-1", name: "Direct PDF reader open checks module status", kind: "security", required: true, status: "passed" },
      { id: "reader-2", name: "PDF viewer internal view maps to Ebook Reader module", kind: "unit", required: true, status: "passed" },
      { id: "reader-3", name: "Authorized PDF/HTML rendering, reading progress, and audio navigation regression", kind: "regression", required: true, status: "not-run" },
    ],
  },
  {
    id: "content-publishing",
    name: "Artikel & Berita",
    area: "Konten",
    description: "Publikasi artikel, berita, komentar, dan interaksi konten.",
    lifecycle: "modularized",
    uiGuarded: true,
    apiGuarded: true,
    modularizationProgress: 100,
    dataOwned: true,
    entryPoints: ["public/pages/artikel.html", "src/app/artikel", "public/js/modules/content-publishing.js", "src/modules/content-publishing/server/index.ts"],
    apiRoutes: ["/api/articles/*", "/api/admin/articles/*", "/api/admin/article-comments", "/api/admin/published-filtered-comments", "/api/articles", "/api/admin/articles"],
    pageRoutes: ["/artikel", "/artikel/*", "/admin/articles"],
    dependencies: ["authentication", "database", "public-site", "admin-console"],
    tests: [
      { id: "content-1", name: "Article module factory and server adapter contract", kind: "unit", required: true, status: "passed" },
      { id: "content-2", name: "Article public and admin API route guard coverage", kind: "security", required: true, status: "passed" },
      { id: "content-3", name: "Article data ownership and active-consumer policy", kind: "security", required: true, status: "passed" },
      { id: "content-4", name: "Article navigation and moderation dependency regression", kind: "regression", required: true, status: "passed" },
    ],
  },
  {
    id: "news-publishing",
    name: "Berita",
    area: "Konten",
    description: "Beranda berita, detail berita, berbagi, dan konten terkait yang dipisahkan dari frontend legacy.",
    lifecycle: "modularized",
    uiGuarded: true,
    apiGuarded: true,
    modularizationProgress: 100,
    dataOwned: true,
    entryPoints: ["public/js/modules/news.js", "public/pages/berita.html", "src/modules/news-publishing/server/index.ts"],
    apiRoutes: ["/api/news/*", "/api/admin/news", "/api/news"],
    pageRoutes: ["/berita", "/berita/*", "/admin/news"],
    dependencies: ["authentication", "database", "public-site", "content-publishing"],
    tests: [
      { id: "news-1", name: "News module factory and server adapter contract", kind: "unit", required: true, status: "passed" },
      { id: "news-2", name: "News API and page route guard coverage", kind: "security", required: true, status: "passed" },
      { id: "news-3", name: "News data ownership and disable policy", kind: "security", required: true, status: "passed" },
      { id: "news-4", name: "News navigation and related-article dependency regression", kind: "regression", required: true, status: "passed" },
    ],
  },
  {
    id: "community-forum",
    name: "Forum Komunitas",
    area: "Komunitas",
    description: "Thread forum, posting, moderasi, dan interaksi komunitas.",
    lifecycle: "modularized",
    uiGuarded: true,
    apiGuarded: true,
    dataOwned: true,
    modularizationProgress: 100,
    entryPoints: ["public/pages/forum.html", "public/js/modules/community-forum.js", "src/modules/community-forum/server/index.ts"],
    apiRoutes: ["/api/forum/*", "/api/admin/forum-moderation", "/api/forum"],
    pageRoutes: ["/forum", "/forum/*", "/admin/forum-moderation"],
    dependencies: ["authentication", "database", "public-site", "admin-console"],
    tests: [
      { id: "forum-1", name: "Frontend factory and server route adapter contract", kind: "unit", required: true, status: "passed" },
      { id: "forum-2", name: "Member session and administrator moderation authorization", kind: "security", required: true, status: "passed" },
      { id: "forum-3", name: "ForumThread and ForumPost isolated data ownership", kind: "security", required: true, status: "passed" },
      { id: "forum-4", name: "Forum navigation, direct route guard, and reply regression", kind: "regression", required: true, status: "passed" },
    ],
  },
  {
    id: "agent-referral",
    name: "Agen & Referral",
    area: "Bisnis",
    description: "Program agen, referral, komisi, kontrak, dan hak terkait.",
    lifecycle: "legacy-integrated",
    uiGuarded: true,
    apiGuarded: true,
    modularizationProgress: 80,
    entryPoints: ["public/pages/agen.html", "public/js/modules/agent-referral.js", "src/modules/agent-referral/server/retail-referral-entitlement.ts", "src/modules/agent-referral/server/index.ts", "src/modules/agent-referral/server/routes/index.ts"],
    apiRoutes: ["/api/agent/*", "/api/referrals/*", "/api/member/commission/*", "/api/member/bonus-vouchers", "/api/admin/bonus-settings", "/api/admin/yearly-royalty", "/api/member/commission", "/api/referrals"],
    pageRoutes: ["/agen", "/agen/*", "/admin/bonus-settings", "/admin/yearly-royalty"],
    dependencies: ["authentication", "database", "payments", "ebook", "referral-policy"],
    tests: baselineTests("agent", ["Referral and commission calculation", "Role and entitlement authorization", "Commission regression"]),
  },
  {
    id: "referral-policy",
    name: "Referral Policy & Bonus Rules",
    area: "Core Domain",
    description: "Kebijakan bonus dan pengaturan referral bersama yang digunakan oleh Pembayaran, Agen & Referral, dan Dashboard Member.",
    lifecycle: "legacy-integrated",
    dataOwned: true,
    modularizationProgress: 90,
    entryPoints: ["src/modules/referral-policy/README.md", "src/modules/referral-policy/server/bonus-settings.ts", "src/modules/referral-policy/server/bonus-settings-policy.ts", "src/modules/referral-policy/server/index.ts"],
    apiRoutes: [],
    pageRoutes: [],
    dependencies: ["database"],
    tests: [
      { id: "referral-policy-1", name: "Bonus setting schema validation and default policy", kind: "unit", required: true, status: "passed" },
      { id: "referral-policy-2", name: "Legacy persisted bonus settings normalization", kind: "unit", required: true, status: "passed" },
      { id: "referral-policy-3", name: "Persisted policy normalization and settings update integration", kind: "integration", required: true, status: "not-run" },
    ],
  },
  {
    id: "payments",
    name: "Pembayaran & Transaksi",
    area: "Keuangan",
    description: "Checkout, QRIS/manual payment, Midtrans, webhook, dan pencatatan transaksi.",
    lifecycle: "legacy-integrated",
    uiGuarded: true,
    apiGuarded: true,
    modularizationProgress: 65,
    entryPoints: ["src/app/checkout", "public/qris", "public/js/modules/payments.js", "src/modules/payments/server/index.ts", "src/modules/payments/server/routes/index.ts"],
    apiRoutes: ["/api/orders/*", "/api/webhooks/*", "/api/member/transactions", "/api/admin/orders/*", "/api/admin/transactions", "/api/cron/expire-orders", "/api/orders", "/api/admin/orders"],
    pageRoutes: ["/checkout/ebook/*", "/admin/transactions"],
    dependencies: ["authentication", "database", "referral-policy"],
    tests: [
      { id: "payments-1", name: "Payment API adapters and module route ownership", kind: "unit", required: true, status: "passed" },
      { id: "payments-2", name: "Checkout, QRIS/manual payment, and Midtrans lifecycle integration", kind: "integration", required: true, status: "not-run" },
      { id: "payments-3", name: "Webhook signature, callback authorization, and replay protection", kind: "security", required: true, status: "not-run" },
      { id: "payments-4", name: "Duplicate callback, idempotency, refund/rejection, and transaction regression", kind: "regression", required: true, status: "not-run" },
    ],
  },
  {
    id: "ai-ide-generator",
    name: "AI IdeBisnis Generator",
    area: "AI",
    description: "Generator ide bisnis, provider AI, poin, dan proses analisis bertahap.",
    lifecycle: "legacy-integrated",
    uiGuarded: true,
    apiGuarded: true,
    modularizationProgress: 65,
    entryPoints: ["src/app/ai-ide-generator", "src/modules/ai-ide-generator/server/analysis-jobs.ts", "src/modules/ai-ide-generator/server/index.ts", "src/modules/ai-ide-generator/server/routes/index.ts"],
    apiRoutes: ["/api/public/ai-ide-generator", "/api/admin/ai-ide-generator", "/api/internal/ai-analysis/*", "/api/member/points/*", "/api/admin/points", "/api/member/points"],
    pageRoutes: ["/ai-ide-generator", "/admin/points", "/admin/ai-ide-generator"],
    dependencies: ["authentication", "database", "ai-provider"],
    tests: baselineTests("ai-ide", ["Generation job end-to-end", "Point and worker authorization", "Provider failure and retry regression"]),
  },
  {
    id: "ai-provider",
    name: "AI Provider & Credentials",
    area: "AI",
    description: "Adapter provider/model, kredensial terenkripsi, dan pengujian koneksi.",
    lifecycle: "modularized",
    uiGuarded: true,
    apiGuarded: true,
    dataOwned: true,
    modularizationProgress: 100,
    entryPoints: [
      "src/app/admin/ai-providers/page.tsx",
      "src/modules/ai-provider/server/index.ts",
      "src/modules/ai-provider/server/client.ts",
      "src/modules/ai-provider/server/credentials.ts",
    ],
    apiRoutes: ["/api/admin/ai-providers/*", "/api/admin/ai-providers"],
    pageRoutes: ["/admin/ai-providers"],
    dependencies: ["authentication", "database", "core-platform"],
    tests: [
      { id: "ai-provider-1", name: "OpenAI-compatible adapter contract and JSON response parsing", kind: "unit", required: true, status: "passed" },
      { id: "ai-provider-2", name: "API credential encryption, decryption, and masking", kind: "security", required: true, status: "passed" },
      { id: "ai-provider-3", name: "Provider rate-limit, retry fallback, and error handling", kind: "integration", required: true, status: "passed" },
      { id: "ai-provider-4", name: "Admin-only provider management and direct route guard", kind: "security", required: true, status: "passed" },
    ],
  },
  {
    id: "business-tools",
    name: "Tools Bisnis",
    area: "Produk",
    description: "Katalog, hak akses, dan seluruh kalkulator serta generator bisnis.",
    lifecycle: "legacy-integrated",
    uiGuarded: true,
    apiGuarded: true,
    modularizationProgress: 70,
    entryPoints: ["src/app/tools-bisnis", "public/js/modules/business-tools.js", "src/modules/business-tools/server/index.ts", "src/modules/business-tools/server/routes/index.ts"],
    apiRoutes: ["/api/member/tools-bisnis/*", "/api/admin/tools-business/*", "/api/member/feature-access", "/api/admin/autopilot/overview", "/api/member/tools-bisnis", "/api/admin/tools-business"],
    pageRoutes: ["/tools-bisnis/*", "/admin/tools-business", "/admin/tools-business/lokasi-bisnis"],
    dependencies: ["authentication", "database", "ai-ide-generator", "ai-provider", "payments", "member-dashboard"],
    tests: baselineTests("business-tools", ["Tool catalog and entitlement flow", "Per-tool server authorization", "Existing tools regression"]),
  },
  {
    id: "marketing-kit",
    name: "Marketing Kit",
    area: "Marketing",
    description: "Aset pemasaran, materi promosi, dan pengelolaan produk terkait.",
    lifecycle: "modularized",
    uiGuarded: true,
    apiGuarded: true,
    dataOwned: true,
    modularizationProgress: 100,
    entryPoints: ["src/app/admin/marketing-kit", "public/js/modules/marketing-kit.js", "src/modules/marketing-kit/server/index.ts"],
    apiRoutes: ["/api/admin/marketing-kit", "/api/member/marketing-kit"],
    pageRoutes: ["/admin/marketing-kit"],
    dependencies: ["authentication", "database", "ebook"],
    tests: [
      { id: "marketing-1", name: "Frontend factory and server adapter contract", kind: "unit", required: true, status: "passed" },
      { id: "marketing-2", name: "Administrator and member session authorization", kind: "security", required: true, status: "passed" },
      { id: "marketing-3", name: "MarketingAsset isolated data ownership", kind: "security", required: true, status: "passed" },
      { id: "marketing-4", name: "Member view, admin page, and API disable guard regression", kind: "regression", required: true, status: "passed" },
    ],
  },
  {
    id: "customer-support",
    name: "Customer Support",
    area: "Operasional",
    description: "Chat dukungan, percakapan CS, dan basis pengetahuan chatbot.",
    lifecycle: "modularized",
    uiGuarded: true,
    apiGuarded: true,
    dataOwned: true,
    modularizationProgress: 100,
    entryPoints: ["src/lib/support-chat-ai.ts", "public/js/modules/customer-support.js", "src/modules/customer-support/server/index.ts"],
    apiRoutes: ["/api/support/*", "/api/admin/support/*"],
    pageRoutes: ["/admin/customer-support", "/admin/help-center"],
    dependencies: ["authentication", "database", "ai-provider", "admin-console"],
    tests: [
      { id: "support-1", name: "Member support widget and server adapter contract", kind: "unit", required: true, status: "passed" },
      { id: "support-2", name: "Member session and admin-position authorization", kind: "security", required: true, status: "passed" },
      { id: "support-3", name: "Support conversation and knowledge data isolation", kind: "security", required: true, status: "passed" },
      { id: "support-4", name: "Widget, admin pages, and API disable guard regression", kind: "regression", required: true, status: "passed" },
    ],
  },
  {
    id: "admin-console",
    name: "Admin Console",
    disablePolicy: "never",
    area: "Administrasi",
    description: "Panel admin, navigasi, pengelolaan pengguna, dan konfigurasi platform.",
    lifecycle: "legacy-integrated",
    apiGuarded: true,
    modularizationProgress: 65,
    entryPoints: ["src/app/api/admin/project-modules/route.ts", "src/modules/admin-console/server/routes/project-modules.ts", "src/app/admin/layout.tsx", "src/app/admin/admin-shell.tsx", "src/modules/admin-console/server/index.ts"],
    apiRoutes: ["/api/admin/project-modules", "/api/admin/positions", "/api/admin/content-filter-words/*", "/api/admin/content-filter-words"],
    pageRoutes: ["/admin", "/admin/struktur-proyek", "/admin/admin-positions", "/admin/autopilot", "/admin/content-filter"],
    dependencies: ["authentication", "database", "core-platform"],
    tests: baselineTests("admin", ["Admin navigation and page access", "Admin API role enforcement", "Admin console regression"]),
  },
  {
    id: "financial-reporting",
    name: "Laporan Keuangan",
    area: "Keuangan",
    description: "Laporan kas masuk, komisi, penarikan, laba bersih, dan biaya operasional.",
    lifecycle: "legacy-integrated",
    disablePolicy: "when-safe",
    uiGuarded: true,
    apiGuarded: true,
    dataOwned: true,
    modularizationProgress: 75,
    entryPoints: ["src/app/admin/financial-reports/page.tsx", "src/app/api/admin/financial-reports/route.ts", "src/modules/financial-reporting/client/admin-page.tsx", "src/modules/financial-reporting/server/index.ts"],
    apiRoutes: ["/api/admin/financial-reports"],
    pageRoutes: ["/admin/financial-reports"],
    dependencies: ["authentication", "database", "payments", "agent-referral", "member-dashboard"],
    tests: baselineTests("financial-reporting", [
      "Administrator authorization for financial report endpoints",
      "Monthly and annual financial calculations using Asia/Jakarta boundaries",
      "Operating expense create, update, delete, and report regression",
    ]),
  },
];

export const MODULE_REGISTRY_VERSION = 1;

export function getProjectModule(moduleId: string): ProjectModule | undefined {
  return PROJECT_MODULES.find((module) => module.id === moduleId);
}

export function calculateProjectCompletion(
  modules: readonly {
    lifecycle: string;
    modularizationProgress: number;
    tests: readonly { required: boolean; status: string }[];
  }[],
  risks: readonly { level: string; status: string }[]
) {
  const requiredTests = modules.flatMap((module) => module.tests.filter((test) => test.required));
  const requiredTestsPassed = requiredTests.filter((test) => test.status === "passed").length;
  const testRegistryComplete = modules.length > 0 &&
    modules.every((module) => module.tests.length > 0 && module.tests.some((test) => test.required));
  const allRequiredTestsPassed = requiredTests.length > 0 && requiredTestsPassed === requiredTests.length;
  const allModulesModularized = modules.length > 0 &&
    modules.every((module) => module.lifecycle === "modularized" && module.modularizationProgress === 100);
  const noOpenHighRisks = !risks.some((risk) => risk.level === "high" && risk.status === "open");
  const implementationComplete =
    testRegistryComplete && allRequiredTestsPassed && allModulesModularized && noOpenHighRisks;
  const rawProgress = modules.length
    ? Math.round(modules.reduce((sum, module) => sum + module.modularizationProgress, 0) / modules.length)
    : 0;

  return {
    implementationComplete,
    testRegistryComplete,
    allRequiredTestsPassed,
    allModulesModularized,
    noOpenHighRisks,
    requiredTestsTotal: requiredTests.length,
    requiredTestsPassed,
    modularizationProgress: implementationComplete ? 100 : Math.min(99, rawProgress),
  };
}

export function getModuleRegistrySummary() {
  const total = PROJECT_MODULES.length;
  const modularized = PROJECT_MODULES.filter((module) => module.lifecycle === "modularized").length;
  const legacy = PROJECT_MODULES.filter((module) => module.lifecycle === "legacy-integrated").length;
  const planned = PROJECT_MODULES.filter((module) => module.lifecycle === "planned").length;
  const totalTests = PROJECT_MODULES.reduce((sum, module) => sum + module.tests.length, 0);
  const passedTests = PROJECT_MODULES.reduce(
    (sum, module) => sum + module.tests.filter((test) => test.status === "passed").length,
    0
  );

  return {
    total,
    modularized,
    legacy,
    planned,
    totalTests,
    passedTests,
    ...calculateProjectCompletion(PROJECT_MODULES, PROJECT_RISKS),
  };
}

export interface ProjectRisk {
  id: string;
  level: "high" | "medium" | "low";
  title: string;
  impact: string;
  mitigation: string;
  status: "open" | "mitigated" | "closed";
}

export const PROJECT_RISKS: ProjectRisk[] = [
  {
    id: "R-001",
    level: "high",
    title: "State frontend masih terkonsentrasi di public/js/app.js",
    impact: "Perubahan satu fitur berpotensi memengaruhi fitur lain karena state dan fungsi berbagi satu objek Alpine.",
    mitigation: "Pisahkan factory dan service per modul secara bertahap dengan kontrak kompatibilitas.",
    status: "open",
  },
  {
    id: "R-002",
    level: "high",
    title: "Hak akses dan endpoint tersebar di banyak route",
    impact: "Menu yang disembunyikan tidak otomatis menutup akses melalui URL atau API langsung.",
    mitigation: "Terapkan module guard di server/API dan tes akses langsung untuk setiap modul.",
    status: "open",
  },
  {
    id: "R-003",
    level: "high",
    title: "Perubahan database dapat berdampak lintas fitur",
    impact: "Penghapusan atau perubahan tabel yang dipakai beberapa modul dapat merusak transaksi dan data historis.",
    mitigation: "Dokumentasikan pemilik data, dependensi schema, migrasi maju, backup, dan prosedur rollback.",
    status: "open",
  },
  {
    id: "R-004",
    level: "medium",
    title: "Baseline pengujian otomatis belum lengkap",
    impact: "Regresi pada fitur yang sudah ada dapat tidak terdeteksi sebelum perubahan dirilis.",
    mitigation: "Bangun Test Registry dan jalankan tes integrasi, keamanan, serta regresi per modul.",
    status: "open",
  },
  {
    id: "R-005",
    level: "medium",
    title: "Frontend publik/member dan Admin memakai pola UI berbeda",
    impact: "Pemisahan modul berisiko membuat tampilan dan navigasi tidak konsisten.",
    mitigation: "Pertahankan homepage sebagai design master dan dokumentasikan kontrak design system bersama.",
    status: "open",
  },
  {
    id: "R-006",
    level: "high",
    title: "Audit keamanan dependensi npm belum dituntaskan",
    impact: "Audit penuh menemukan 12 kerentanan (1 critical, 4 high, 7 moderate). Audit production-only masih menemukan 5 (4 high, 1 moderate): Prisma 6.19.0/@prisma-config/deepmerge-ts/effect dan Next.js 15.5.28. Critical cross-spawn berada pada dependency tree pengembangan.",
    mitigation: "Perbarui cross-spawn dan Next.js ke patch aman yang kompatibel. Prisma 6.19.0 saat ini hanya menawarkan fix audit melalui Prisma 7.10.1 (major); lakukan kajian migrasi Prisma 7, validasi schema/client, dan uji seluruh transaksi sebelum upgrade. Jalankan ulang audit penuh dan production-only, TypeScript, Prisma validate, ESLint, dan production build.",
    status: "open",
  },

];
