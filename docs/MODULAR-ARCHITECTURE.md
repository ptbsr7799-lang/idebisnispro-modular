# IdeBisnisPro Modular Architecture

## Tujuan

Mengubah IdeBisnisPro menjadi platform berbasis modul yang dapat dikembangkan, diuji, diaktifkan, dinonaktifkan, dan pada akhirnya dilepas tanpa merusak fitur lain.

## Kondisi baseline

Repository awal masih menggunakan:
- Frontend publik/member berupa HTML, CSS, JavaScript, dan Alpine.js di `public/`.
- Halaman Admin dan API berbasis Next.js di `src/app/`.
- Logika frontend lintas fitur masih terkumpul di `public/js/app.js`.
- Autentikasi, akses data, dan layanan bersama berada di `src/lib/`.
- Skema data dan migrasi berada di `prisma/`.

Registry awal berada di `src/modules/registry.ts`. Status `legacy-integrated` berarti metadata modul sudah dicatat, tetapi implementasi belum dipisahkan dan tidak boleh dinonaktifkan atau dihapus melalui registry.

## Lapisan arsitektur target

1. **Core Platform** — konfigurasi, autentikasi, session, logging, error handling, navigasi, design system, dan kontrak lintas modul.
2. **Module Registry** — metadata modul, lifecycle, dependensi, entry point, API, permission, dan test suite.
3. **Feature Modules** — setiap modul memiliki UI, style, logic, konfigurasi, API/service, permission, dependensi, serta pengujian yang dimiliki modul.
4. **Adapters** — integrasi ke database, storage, payment gateway, email, dan AI provider melalui kontrak yang stabil.
5. **Admin Governance** — pengelolaan status modul, dependensi, versi, progres, risiko, dan hasil pengujian.

## Aturan wajib

- Modul tidak boleh mengimpor implementasi internal modul lain secara langsung; gunakan kontrak publik atau service interface.
- Core tidak boleh berisi logika bisnis spesifik fitur.
- Menyembunyikan menu bukan mekanisme keamanan. API dan server action harus memeriksa autentikasi, role, entitlement, dan status modul.
- Modul yang dinonaktifkan harus menolak akses UI dan API terkait, tetapi data tidak boleh dihapus.
- Penghapusan permanen memerlukan audit dependensi, migrasi data, backup, dan persetujuan owner.
- Perubahan schema harus melalui migrasi Prisma yang dapat ditinjau; jangan mengubah database produksi otomatis.
- Desain frontend tetap mengikuti homepage IdeBisnisPro sebagai design master: biru-putih, logo roket, tipografi, navigasi, tombol, kartu, formulir, tabel, jarak, dan responsivitas.
- Halaman member tetap berada di dalam dashboard frame yang sudah ada; jangan membuat shell duplikat.
- Admin dapat tetap menggunakan Next.js. Pemisahan modul tidak mewajibkan penggantian framework.

## Siklus lifecycle modul

`planned` → `legacy-integrated` → `modularized` → `disabled` → `removed`

Perubahan lifecycle harus memiliki catatan perubahan. `disabled` tidak sama dengan `removed`. Modul tidak boleh mencapai status `modularized` hanya karena foldernya sudah dipindah.

## Kriteria modul dinyatakan modular

- Batas file dan tanggung jawab jelas.
- Tidak ada ketergantungan ke state global internal modul lain.
- Kontrak UI, service/API, data, dan permission terdokumentasi.
- Dependensi terdaftar dan tidak membentuk siklus.
- Tes unit/integrasi/keamanan/regresi yang diwajibkan lulus.
- Toggle nonaktif diuji pada navigasi, route langsung, API, dan proses latar belakang.
- Tidak ada regresi kritis atau masalah keamanan/data terbuka.

## Tahapan migrasi

1. Inventarisasi dan baseline tes.
2. Bangun Core Platform dan kontrak module registry.
3. Pisahkan layanan bersama dari logika fitur.
4. Migrasikan modul dengan risiko rendah terlebih dahulu.
5. Migrasikan modul yang terkait pembayaran, autentikasi, AI, dan hak akses setelah kontraknya stabil.
6. Terapkan enable/disable yang ditegakkan di server.
7. Audit dan aktifkan prosedur penghapusan modul.
8. Jalankan tes regresi penuh sebelum rilis.

## Progres dan kualitas

Progress pada Admin adalah progres **modularisasi**, bukan persentase fitur bisnis yang sudah tersedia. Status pengujian awal adalah `not-run`; tidak boleh ditampilkan sebagai lulus sebelum benar-benar dieksekusi.


## Snapshot implementasi — 5 Desember 2026

Pemisahan runtime frontend tahap awal telah diterapkan pada:

- `ebook-reader`: state pembaca PDF/HTML, progres baca, rendering PDF, dan text-to-audio.
- `ebook-catalog`: katalog, etalase, detail ebook, ulasan, dan analitik klik.
- `member-library`: klaim ebook gratis, koleksi, favorit, sembunyikan/pulihkan, dan daftar buku member.
- `member-dashboard`: profil, statistik member, riwayat transaksi, dan penarikan.
- `agent-referral`: status agen, mode referral, daftar referral, komisi, riwayat komisi, dan voucher bonus.
- `customer-support`: widget bantuan mandiri yang dimuat secara independen dari modul frontend.
- `payments`: checkout, order, QRIS manual, dan alur pembayaran Midtrans.
- `authentication`: login, registrasi, OTP, reset password, sesi, dan referral code.
- `marketing-kit`: aset pemasaran, materi promosi, dan fungsi berbagi.
- `community-forum`: thread, komentar, dan balasan forum.
- `news`: daftar berita, detail, berbagi, dan konten terkait.
- `content-publishing`: daftar artikel, detail, TOC, komentar, like, dan berbagi.

Setiap modul mendaftarkan factory pada `window.IdeBisnisProModules`. `public/js/app.js` menyusun state dan method Alpine dengan object spread, sedangkan `public/template.html` memuat setiap modul sebelum aplikasi utama. File utama sekarang berfungsi terutama sebagai shell/orchestrator dan berkurang dari sekitar 5.590 menjadi sekitar 650 baris.

**Batas status:** seluruh modul hasil ekstraksi masih berstatus `legacy-integrated`. Pemisahan file dan pemeriksaan kontrak factory belum membuktikan isolasi penuh, keamanan API, perilaku nonaktif, atau regresi browser. Status hanya boleh dinaikkan setelah pengujian integrasi, keamanan, dan regresi yang diwajibkan benar-benar lulus. Lapisan server/API dan database masih harus diberi batas kepemilikan serta guard modul sebelum fitur dapat dinonaktifkan atau dihapus dengan aman.


## Runtime enablement dan server guard

Fondasi pengaturan runtime telah ditambahkan:

- `ProjectModuleSetting` menyimpan status aktif/nonaktif per ID modul.
- `src/modules/runtime.ts` menghitung status, memeriksa dependensi aktif, dan menolak penonaktifan sebelum syarat keamanan terpenuhi.
- `src/middleware.ts` menjadi guard terpusat untuk API dan halaman yang terdaftar. Guard aktif ketika lifecycle modul sudah `modularized`; modul legacy tetap berjalan normal.
- `/api/admin/project-modules` menyediakan pengelolaan status khusus admin.
- `/api/public/project-modules` menyajikan manifest aktif untuk frontend.
- Halaman Admin Struktur & Progres Proyek menampilkan kontrol modul. Tombol nonaktif tetap terkunci sampai UI, API/server, kepemilikan data, dependensi, dan seluruh tes wajib tervalidasi.

Seluruh 105 file API saat ini telah memiliki pemilik pada registry, kecuali dua endpoint pengelolaan manifest modul yang memang menjadi endpoint sistem. Pola route duplikat ditolak oleh pemeriksaan registry.

**Status keamanan saat ini:** 6 dari 21 modul pada registry saat snapshot terakhir telah mencapai lifecycle `modularized`: Website Publik, Artikel & Berita, Berita, Forum Komunitas, AI Provider & Credentials, Marketing Kit, dan Customer Support. Modul tersebut memiliki pemetaan data yang disetujui. Modul lain tetap berjalan sebagai legacy dan kontrol penonaktifannya terkunci. Status aktif/nonaktif aktual tetap dihitung dari dependensi, status konsumen model, dan tes wajib; jangan menyimpulkan bahwa semua modul modular otomatis dapat dinonaktifkan.


## Pemisahan layanan server

Layanan bersama yang sebelumnya berada di `src/lib` telah dipindahkan ke kepemilikan modul:

- Authentication: auth, member access, OAuth, OTP, dan email.
- AI Provider: client provider dan enkripsi kredensial.
- AI Ide Generator: worker/job analisis bisnis.
- Agent Referral: pengaturan bonus dan entitlement referral.
- Ebook: pembersihan aset storage.
- Customer Support: layanan jawaban knowledge base berbantuan AI.
- Admin Console: content moderation/filter.
- Database: Prisma client dan Supabase admin client.

File lama di `src/lib` sekarang menjadi compatibility re-export agar API route dan halaman lama tidak perlu diubah sekaligus. Ini menjaga migrasi bertahap tanpa memutus impor yang sudah berjalan. Setiap modul memiliki `server/index.ts` sebagai entry point layanan server; registry checker memastikan seluruh entry point yang terdaftar benar-benar ada. Kode di dalam `src/modules/**/server/` wajib mengimpor layanan dari modul pemiliknya secara langsung dan tidak boleh kembali melalui compatibility wrapper `@/lib/*`; pemeriksaan registry kini menegakkan batas ini untuk seluruh modul server.


## Kepemilikan model database

Seluruh 56 model Prisma sekarang dipetakan ke satu pemilik logis melalui `src/modules/database/model-ownership.ts`. Peta juga mencatat konsumen lintas modul dan membedakan model yang masih shared dengan model yang sudah memiliki calon pemilik tetapi belum diisolasi.

Pemetaan ini **bukan** klaim bahwa tabel sudah terpisah. Pemeriksaan otomatis membandingkan semua deklarasi model pada `schema.prisma` dengan peta kepemilikan; model baru tidak boleh ditambahkan tanpa menentukan pemilik dan konsumennya. `dataOwned: true` berarti seluruh model milik modul telah memiliki pemilik logis dan daftar konsumen yang terverifikasi. Isolasi tetap diperiksa per model oleh runtime; nilai ini tidak mengizinkan penonaktifan jika masih ada konsumen aktif atau model berstatus `mapped-legacy`. `BonusSetting` kini dimiliki modul internal `referral-policy`, yang menjadi sumber tunggal validasi dan normalisasi aturan bonus. Agent & Referral, Payments, dan Dashboard Member bergantung pada modul kebijakan ini. Agent & Referral tetap mengonsumsi data Order milik Payments, tetapi Payments tidak lagi bergantung pada Agent & Referral; pemisahan ini menghilangkan siklus dependensi sambil menjaga penguncian penonaktifan berdasarkan konsumen model.

## Regression hardening — direct member dashboard access

The public/member template must not treat a query parameter as proof of authentication.

- Initial frontend state accepts only the public ebook view from the query string; `?view=dashboard` starts at the public home view.
- Navigation to the dashboard checks the already-verified member session and opens the login flow when no session exists.
- After `/api/auth/me` returns, an unauthenticated dashboard deep link is returned to the public home view.
- The module validation script checks these conditions to prevent the regression from silently returning.

This frontend behavior is a user-interface boundary only. Every member API must continue to verify the session and authorization independently; the frontend and middleware are not substitutes for route-level authorization.

## Module disable safety policy

The runtime policy is deliberately stricter than hiding a menu:

- Enabling a module checks the full transitive dependency chain, not only direct dependencies.
- Disabling a module is blocked while any enabled direct or transitive dependent still uses it.
- For runtime disable, every owned model must be `isolated`, or be `shared-legacy` with every declared consumer already disabled. A `mapped-legacy` model always blocks disable.
- A module may be marked fully modularized only when its required tests pass, UI/API boundaries are verified, and every owned model has a verified owner/consumer map. Cross-module data use is allowed only when declared as a dependency and enforced by the runtime disable policy.
- The `ProjectModuleSetting` table has Row Level Security enabled and no anonymous/authenticated policy. Runtime access is server-side.
- Permanent code removal is stricter than runtime disable: every owned model must be `isolated`, all dependents must be inactive, required tests must pass, and data archival/foreign-key review must be complete.

The registry tracks required test scenarios per module and shows their status in the Admin project-structure page. A passed status is only assigned when a matching automated contract/guard check is present; it does not replace browser, real-database, or laptop regression tests. CI executes the module registry/contract checks, frontend factory smoke checks, API ownership checks, dependency-policy checks, TypeScript, Prisma schema validation, ESLint, and production build. Browser workflows, real authentication/payment flows, database migration execution, and laptop regression tests remain separate release gates.

## Frontend composition boundary

The Alpine application shell in `public/js/app.js` is the only composition root. A feature factory must export only its own state and methods; it must not spread another feature factory into itself. This prevents hidden transitive ownership and duplicate state/method overrides. The registry check loads every frontend factory in isolation, rejects duplicate exported keys, and verifies that each factory is composed by the shell exactly once.


## Modul yang sudah dimodularisasi

Modul `news-publishing` menjadi modul pertama yang memenuhi seluruh gerbang modularisasi:

- Frontend factory `public/js/modules/news.js` tetap berdiri sendiri.
- Logika API publik dan admin berada di `src/modules/news-publishing/server/`; App Router hanya menjadi adapter.
- API `/api/news` dan `/api/admin/news`, halaman `/berita`, `/admin/news`, serta view `template.html?view=berita` terdaftar pada guard.
- Model Prisma `News` mempunyai satu pemilik logis, tanpa konsumen lintas modul.
- Dependensi ke `content-publishing` dicatat karena tampilan berita dapat memuat artikel terkait.
- Tes kontrak factory, adapter, route guard, kepemilikan data, dan kebijakan disable terdaftar lulus di pemeriksaan CI.

Status ini adalah isolasi kepemilikan logis pada tabel `News` di schema PostgreSQL yang sama, bukan pemindahan ke schema database terpisah. Modul lain tetap terkunci sampai batas data mereka memenuhi syarat yang sama.


### Content Publishing

Modul Content Publishing juga telah dimigrasikan:

- API artikel publik, detail, komentar, likes, pengelolaan admin, dan moderasi komentar dipindahkan ke `src/modules/content-publishing/server/`.
- Seluruh App Router API terkait sekarang menjadi adapter tipis.
- Halaman `/artikel` dan `/admin/articles`, view `template.html?view=artikel`, serta semua API artikel masuk dalam guard.
- Model `ArticleComment`, `ArticleLike`, dan `ArticleView` terisolasi secara logis. Model `Article` mencatat News sebagai konsumen API yang eksplisit.
- Content Publishing bergantung pada Admin Console untuk layanan filter/moderasi dan menjadi dependensi News untuk artikel terkait.

Akibatnya, Content Publishing tidak dapat dinonaktifkan selama News masih aktif. Setelah News dinonaktifkan, kebijakan runtime mengizinkan Content Publishing dinonaktifkan karena konsumen data lintas modulnya sudah tidak aktif.

## Runtime guard hardening — 5 Desember 2026

The central route policy is now isolated in `src/modules/route-policy.ts` and covered by executable checks for exact routes, wildcard roots, nested paths, sibling-prefix rejection, template views, legacy-module bypass, and multiple guarded modules.

The middleware queries only disabled module settings and selects both `id` and `enabled`. This is required because the guard must identify which matched module is disabled. A missing environment configuration, missing settings table, or unavailable status endpoint remains fail-closed for every route belonging to a module already declared `modularized`. The browser runtime also uses a deliberately restricted fallback: the public entry point and infrastructure needed for recovery remain available, while member dashboard and feature modules are hidden until the server manifest can be verified. This avoids treating a network failure as permission to expose a feature whose runtime status is unknown.

## AI Provider module

The AI Provider module now owns its admin API handlers, provider adapters, and credential encryption implementation under `src/modules/ai-provider/server/`. The Next.js API route files are thin adapters. Its Admin page route and API routes are registered for central runtime guarding.

Automated CI checks exercise:
- OpenAI-compatible JSON response parsing and request authorization headers.
- AES-256-GCM credential encryption/decryption, ciphertext integrity, and API-key masking.
- Retry without unsupported JSON mode, rate-limit retry metadata, and network failure handling.
- Admin-only access checks and route ownership/guard registration.

The `AIProviderConfig` model is assigned to AI Provider. Its declared consumers (AI Ide Generator and Customer Support) are explicit dependencies, so the runtime will not permit AI Provider to be disabled while either consumer remains active. This is logical ownership within the existing shared Prisma schema; it is not a claim that the table has been moved to a separate database schema.

## Authentication route ownership — 5 Desember 2026

All 12 authentication API route implementations (login, logout, current session, registration, OTP verification/resend, password reset, forgot password, Google OAuth start/callback, and Facebook OAuth start/callback) now live under `src/modules/authentication/server/routes/`. The App Router files retain only HTTP-handler re-exports and static route configuration. A module route index exposes unique named operations without colliding HTTP method names.

Authentication remains `legacy-integrated` and cannot be disabled: it owns the shared `User` identity boundary and is a dependency of member, payment, content, and administrative modules. Moving route code into the module does not make the identity database independently removable. Real OAuth-provider callbacks, email delivery, CAPTCHA, and session/browser flows remain release-gate tests. Internal Authentication services and route handlers now import the Database, session, OAuth, OTP, and mail implementations through module-owned paths rather than `src/lib` compatibility wrappers. Automated checks exercise password hashing/verification and signed-session integrity; end-to-end login, OTP, OAuth, mail delivery, and role-authorization tests remain pending.

## Member Library route ownership — 5 Desember 2026

The member library collection, free-ebook claim, authorized HTML/PDF reader delivery, and reading-progress API implementations now live under `src/modules/member-library/server/routes/`. Their App Router files are thin adapters and the module server index exposes unique named operations. The dashboard menu already maps the Library subview to the `member-library` runtime status, while each API route independently checks member access and resource ownership.

Member Library remains `legacy-integrated`: its data models and consumers are still shared with Ebook and Ebook Reader. It must not be disabled until those ownership and dependency boundaries are proven and the reader/purchase flows pass their required integration and security tests.

## Member Dashboard route ownership — 5 Desember 2026

Member profile/settings, member statistics, withdrawal requests, and administrator withdrawal review handlers now live under `src/modules/member-dashboard/server/routes/`. The Next.js route files are thin adapters. The module's server index exposes distinct operation names, while existing session and role checks remain inside the owned handlers.

Member Dashboard remains `legacy-integrated` because identity, withdrawals, entitlements, and financial history still share database models with other modules. The dashboard shell must remain available as the parent frame; feature subviews are independently filtered by their own module status.

## Ebook catalog API ownership — 5 Desember 2026

Public ebook catalog, view analytics, review listing/submission, and view-event handlers now live under `src/modules/ebook/server/routes/`. Their App Router files are thin adapters and the module server index exposes the named route operations. The existing catalog and detail frontend factory remains under `public/js/modules/ebook-catalog.js`.

Ebook remains `legacy-integrated`: purchases, entitlements, saved-library records, and reading progress cross the Payments, Member Library, and Ebook Reader boundaries. Admin upload and catalog-management APIs are the next server-route migration group; no ebook data or schema has been removed or migrated.

## Core module protection

The registry now supports an explicit `disablePolicy`. Core Platform, Authentication, Database & Storage, and Admin Console are marked `never` and cannot be disabled even if their dependency/test checks would otherwise allow it. This prevents an administrator from disabling the identity, persistence, or governance foundation required to recover and manage the platform. The policy is enforced in the server-side runtime eligibility function and covered by CI checks.

### Ebook administration API ownership

The admin ebook catalog CRUD, category management, review moderation, analytics, cover upload, and HTML upload handlers have also moved into `src/modules/ebook/server/routes/admin/`. Their original App Router endpoints now only re-export the module-owned handlers and route configuration. CI checks all public and admin Ebook route adapters. The Admin page URLs remain part of the existing Admin shell; the feature's server APIs stay owned by Ebook.

## Payments route ownership — 5 Desember 2026

The order creation/listing, order payment and manual proof, Midtrans webhook, expiry worker, administrator order listing/verification/rejection, and member transaction handlers have moved into `src/modules/payments/server/routes/`. The App Router endpoints are now adapters. Payment-to-payment handler reuse (including webhook verification) stays within the Payments module rather than importing another App Router file.

Payments remains `legacy-integrated` because Order, OrderItem, commission, voucher, ebook entitlement, and member records are shared across modules. No financial route is enabled for runtime disablement yet. Payment provider signatures, idempotency, refund/rollback, webhook replay, and end-to-end order flows remain mandatory live integration tests.

## Business Tools route ownership — 5 Desember 2026

All 16 member Tools Bisnis endpoints (catalog, cash flow, BMC validation/jobs, KPI, enterprise tools, GCG, HPP/BEP, IPO readiness, NDA, business location, franchise MOU, pitch deck, financial projection, SOP, and DCF valuation) now live under `src/modules/business-tools/server/routes/member/`. The Admin tools catalog, business-location settings, and autopilot overview handlers are also module-owned under `server/routes/admin/`. The original App Router files are adapters only.

Business Tools remains `legacy-integrated`: workspaces, entitlements, and analysis jobs still have shared database ownership. The BMC job flow explicitly depends on AI Ide Generator services. The module cannot be disabled until data ownership, dependent workflows, and all required tool regressions are proven.

## Agent & Referral route ownership — 5 Desember 2026

Agent order/package/status, referral overview, member commission/history, bonus voucher, admin bonus settings, and yearly royalty handlers now live under `src/modules/agent-referral/server/routes/`. Their App Router files are adapters only; the existing referral bonus and entitlement services remain in the same module.

Agent & Referral remains `legacy-integrated` because commission, voucher, order, user, and bonus models are shared with Payments and Member Dashboard. Its financial calculations and payout-related operations require dedicated regression tests before any disablement.

## AI Ide Generator route ownership — 5 Desember 2026

The public AI Ide Generator configuration endpoint, Admin provider/settings management endpoint, member AI-point wallet/purchase endpoints, Admin point-package management endpoint, and internal analysis worker now live under `src/modules/ai-ide-generator/server/routes/`. The App Router endpoints are adapters; the existing staged analysis job service remains under the same module. Business Tools calls the job service through the module's compatibility export and declares the dependency explicitly.

AI Ide Generator remains `legacy-integrated` because AI point wallets, purchases, provider settings, and tool analysis jobs are shared with other domains. Its live generation, debit/refund, worker-secret, and provider-failure paths still require integration tests before runtime disablement.

## Admin Console route ownership — 5 Desember 2026

Admin positions, database table listing/detail, financial reports, and content-filter word management handlers now live under `src/modules/admin-console/server/routes/`. Their App Router endpoints are thin adapters. Admin Console remains a protected core module and is marked non-disableable; this migration only establishes code ownership and does not change permissions or database access.


### Frontend ownership follow-up — 5 Desember 2026

The former `member-account.js` factory has been replaced by `member-dashboard.js`. Profile settings, member statistics, transaction history, and withdrawal state/methods now belong to Member Dashboard; those feature states are no longer declared in the application shell.

Referral levels, agent status/business mode, commission summary/history, and bonus-voucher state/methods now belong to `agent-referral.js`. Member Dashboard may call the commission refresh operation through the composed Alpine instance, but does not own its implementation.

The support widget is located at `public/js/modules/customer-support.js` and is registered in the Customer Support module entry points. It remains a self-contained browser widget because it owns a separate DOM surface rather than Alpine dashboard state.

The shared Admin navigation now reads the same public module manifest and filters feature links by their owning module. Recovery-critical Admin links remain visible if the manifest cannot be loaded; feature links fail closed. The registry checker validates that every Admin navigation module ID exists in `PROJECT_MODULES`.

Every Next.js App Router `page.tsx` is now required to resolve to exactly one module through `pageRoutes`; the dedicated `/module-unavailable` recovery page is intentionally unowned and excluded from the guard matcher. Every registered page route must also exist in the Next.js middleware matcher. This keeps Admin navigation, route ownership, and server-side module guards aligned. The API ownership check now also requires every `src/app/api/**/route.ts` endpoint to resolve to exactly one module. The public module manifest belongs to Core Platform, while the authenticated Admin module-settings endpoint belongs to Admin Console; both App Router files are thin adapters. `ProjectModuleSetting` is logically owned by Core Platform because it stores runtime governance state, not general application data.

## Module addition and removal workflow

New modules can be scaffolded consistently with `npm run module:create -- <id> "<Nama>" "<Area>" "<Deskripsi>"`. The generator creates the module README, server entry point, and optional client factory. It refuses duplicate IDs and refuses to overwrite existing files. It deliberately does not register the module automatically: the owner must review its dependencies, route ownership, data models, runtime guard, and required tests before adding it to `PROJECT_MODULES`.

Before removing an existing module, run `npm run module:remove:check -- <module-id>`. This read-only gate checks the live `ProjectModuleSetting`, module lifecycle, required tests, active dependents, protected-core policy, and whether every owned database model is isolated. A passing result is only permission to prepare a reviewed Pull Request; it does not delete files or database records. Applied Prisma migrations must never be deleted from history. Any data archive/transfer and foreign-key review must be handled explicitly in the removal PR.

## Frontend runtime fail-closed behavior

The browser module runtime now starts with only the recovery-critical shell modules enabled. If the public module manifest cannot be loaded or validated, feature menus and views are hidden instead of assuming every module is enabled. Server middleware and API authorization remain the final enforcement layer. CI includes an offline simulation to verify this fallback.

## Guard fallback and redirect-loop prevention

Disabled or unverifiable modular pages now redirect to `/module-unavailable`, a dedicated page deliberately excluded from the middleware matcher. They no longer redirect to `/`, which is itself a guarded Public Site route and could create a redirect loop if the Public Site module or status service were unavailable. API requests continue to receive explicit 404/503 JSON responses.

## Core Platform code ownership

Runtime module listing, enable/disable eligibility, route matching, and safe-removal policy now live under `src/modules/core-platform/server/`. The previous `src/modules/runtime*.ts` and policy files remain thin compatibility exports so existing imports do not break. Core Platform remains protected and not yet declared complete because its shared app shell, global styles, configuration, and baseline regression tests still need consolidation.
