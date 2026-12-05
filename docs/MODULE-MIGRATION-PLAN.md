# Module Migration Plan

## Baseline inventory

The initial module catalog is maintained in `src/modules/registry.ts`. It is intentionally descriptive and does not yet switch runtime behavior.

## Migration order

| Wave | Modules | Reason |
|---|---|---|
| 0 | Core Platform, Registry, Test Registry | Establish stable contracts and guardrails |
| 1 | Public Site, Content Publishing | Lower-risk boundaries and visible UI ownership |
| 2 | Ebook, Community Forum, Marketing Kit | Feature-level UI/API/data boundaries |
| 3 | Member Dashboard, Business Tools | Entitlement and member-session integration |
| 4 | Agent & Referral, Payments & Transactions | Financial and data-integrity risk |
| 5 | AI Provider, AI Ide Generator, Customer Support | Credentials, worker, quota, and provider risk |
| 6 | Authentication, Database, Admin Console | Cross-cutting infrastructure; migrate only after dependent modules |

## Required migration record per module

- Current entry points and API routes.
- Public module contract.
- Dependencies and reverse dependencies.
- Data ownership and migration impact.
- Permission and entitlement checks.
- Enable/disable behavior for UI, direct routes, APIs, jobs, and webhooks.
- Unit, integration, security, and regression test results.
- Rollback steps and owner approval.

## Completion policy

A module remains `legacy-integrated` until all required migration and verification steps pass. Tests are `not-run` until executed in a real test environment. No project or module may be marked 100% complete with required tests missing or critical risks open.


## Current execution checkpoint — 5 December 2026

| Area | Runtime boundary | Current state | Remaining proof |
|---|---|---|---|
| Ebook Reader | `public/js/modules/ebook-reader.js` | Extracted and composed by app shell | Browser reader, audio, access-control, and progress regression tests |
| Community Forum | `public/js/modules/community-forum.js` | Extracted and composed by app shell | Thread/comment integration, authorization, and navigation regression |
| News | `public/js/modules/news.js` | Extracted and composed by app shell | Listing/detail, visibility, and navigation regression |
| Article Publishing | `public/js/modules/content-publishing.js` | Extracted and composed by app shell | Like/comment, SEO, permission, and navigation regression |

The automated registry check loads each factory in an isolated Node VM and checks its exported state/method contract plus script load order. This is a structural check, not a substitute for browser or API integration tests. These four areas remain `legacy-integrated` until the remaining proof is completed.

Remaining migration targets (13 legacy-integrated modules): Core Platform, Authentication, Database, Member Dashboard, Member Library, Ebook, Ebook Reader, Agent & Referral, Payments, AI Ide Generator, Business Tools, Admin Console, and Financial Reporting. Their primary server/API route implementations are now module-owned with thin App Router adapters. Remaining blockers are verified model ownership/consumer boundaries, module dependency proof, browser/API integration tests, and financial/security regression. Do not mark them removable until every required gate passes.


### Frontend extraction update — 5 Desember 2026

Runtime factories now also exist for:

- `authentication` — login, registration, OTP, reset password, logout, referral capture/link.
- `ebook-catalog` — catalog, dynamic storefront, ebook details, reviews, and analytics.
- `member-library` — free claims, library collection, favorites, hide/restore.
- `member-dashboard` — profile/settings, member statistics, transaction history, and withdrawals.
- `agent-referral` — agent status/business mode, referral, vouchers, commission summary, and commission history.
- `payments` — order history, checkout, QRIS manual proof, and Midtrans handoff.
- `marketing-kit` — marketing assets and generated sharing material.
- `business-tools` — business tool catalog and member entitlement loading.

The member/account state that was previously adjacent to ebook state has been reassigned to its own factories. The article/news/forum factories remain composed directly by the application shell. Every runtime factory is included in the Node VM contract check and must be loaded before `public/js/app.js`.

The frontend split and server/API ownership milestones are now in place. The next blocking milestone is verified model ownership and browser/API integration testing for the 13 remaining legacy-integrated modules. Structural CI checks are not a substitute for real reader, payment, referral, authentication, and business-tool regression tests.


### Runtime safety framework — 5 Desember 2026

Implemented:
- Persistent `ProjectModuleSetting` table and Prisma model.
- Admin-only read/update API plus public enabled-module manifest.
- Dependency-aware disable eligibility and environment check for the Supabase service-role guard.
- Central Next middleware for registered API and page paths, including shared `template.html?view=...` views.
- Frontend runtime filters header, member dashboard navigation, Admin navigation, and internal detail/reader views after loading the enabled-module manifest.
- Registry check now requires explicit ownership for every API route file and exactly one module owner for every Next.js `page.tsx` (55 pages audited); the two module-manifest endpoints and dedicated recovery page are intentionally exempt.
- Every registered page route must also appear in the middleware matcher.
- The Admin navigation module IDs and URLs are checked against the registry.
- A static scan now checks Prisma model access in every module server file against the database owner/consumer map; cross-module reads and writes must be declared explicitly.
- Module removal checks include transitive active dependents and active consumers of owned models.
- `npm run modules:check` runs before both `npm run dev` and `npm run build`.
- CI also verifies that real `.env` files are not tracked and `.env.example` contains placeholders only.

Runtime-guarded and marked `modularized` at 100%:
- `public-site`
- `content-publishing`
- `news-publishing`
- `community-forum`
- `ai-provider`
- `marketing-kit`
- `customer-support`

The other 13 modules remain `legacy-integrated` and their disable controls remain locked. `dataOwned` confirms that every owned model has a reviewed logical owner/consumer map; it does not bypass per-model runtime checks. A `shared-legacy` model may be used only while every declared consumer is disabled; a `mapped-legacy` model blocks disable. Permanent code removal is stricter and requires every owned model to be isolated, dependents inactive, required tests passed, and data archival/foreign-key review. The module toggles require the `ProjectModuleSetting` migration and both `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` on the server. The table has RLS enabled and no client-facing policies.


### Server service ownership — 5 Desember 2026

The following service files now live under their owning module's `server/` directory, with `src/lib` compatibility re-exports retained:

- Authentication: `auth`, `member-access`, `oauth`, `otp`, `mail`.
- AI Provider: `client`, `credentials`.
- AI Ide Generator: `analysis-jobs`.
- Agent Referral: `bonus-settings`, `retail-referral-entitlement`.
- Ebook: `storage-cleanup`.
- Customer Support: `chat-ai`.
- Admin Console: `content-filter`.
- Database: `prisma`, `supabase-admin`.

This establishes service ownership without rewriting public URLs or changing API contracts. Route-specific handlers have since been moved into module-owned `server/routes/` folders for Authentication, Member Dashboard, Member Library, Ebook, Payments, Agent & Referral, AI Ide Generator, Business Tools, and Admin Console. Their original App Router files remain thin adapters. These modules remain locked while their shared database and integration contracts are verified.


### First completed module: News

The public and admin News API handlers were moved into `src/modules/news-publishing/server/`; the Next.js route files now only re-export the module handlers. The News page paths and shared template view are covered by the central middleware. The News model is the first record marked `isolated` in the logical ownership manifest. Its dependency on Content Publishing is explicit for related-article rendering.

The automated CI checks validate its factory contract, API adapters, route ownership, middleware mapping, model ownership, and disable eligibility. Real browser flows and laptop regression still remain a release gate before production use.


### Second completed module: Content Publishing

The Article collection/detail/comment/like APIs and the admin article/comment/moderation APIs now live under `src/modules/content-publishing/server/`. App Router files are thin adapters. The Article interaction models are isolated; the Article model declares News as an API consumer. Because News depends on Content Publishing, the admin control blocks Content Publishing from being disabled until News is disabled first. The runtime policy also checks the shared-data consumer state rather than relying only on a static flag.

### Backend route ownership update — 5 Desember 2026

The following route families now have module-owned implementations and thin App Router adapters, with route ownership enforced by the CI registry checker:

- Authentication: all 12 login, registration, OTP, reset, session, and OAuth endpoints.
- Member Dashboard: settings, statistics, withdrawal request, and Admin withdrawal review.
- Member Library: collection, free-ebook claim, HTML/PDF delivery, and reading progress.
- Ebook: public catalog/events/reviews/views plus Admin catalog, category, moderation, analytics, and upload endpoints.
- Payments: orders, payment/manual proof, Midtrans webhook, expiry worker, Admin verification/rejection, and member transactions.
- Agent & Referral: agent order/package/status, referral, commission, voucher, bonus settings, and yearly royalty.
- AI Ide Generator: generator settings, point wallet/purchase, Admin points, and internal worker.
- Business Tools: all 16 member tool endpoints plus Admin tools and location settings.
- Admin Console: positions, database inspection, financial reports, and content-filter word management.

A module's route code being moved does not automatically make its data removable or its runtime switch safe. The 100% completion gate now requires all modules modularized, all required tests passed, and no open high risks. The Admin page reflects this gate and cannot show 100% while any condition remains unmet.


### Cross-module data coupling found during static review

- Payment order creation, verification, rejection, Midtrans webhook, and expiry handlers access models owned by Agent & Referral, Ebook, AI Ide Generator, and Member Dashboard in addition to Payment-owned Order data.
- Member Library owns SavedEbook and reading progress, while Ebook and Ebook Reader consume those models; Ebook also owns catalog data consumed by Member Library. These relationships must remain explicit in the ownership map.
- These are not reasons to force-enable dependencies or mark modules complete. Before independent disable/removal, either extract stable service contracts/orchestration boundaries or prove that the declared model consumers and dependency graph safely block incompatible combinations.
- The Admin Structure page now exposes each module's model owners and consumers so these relationships can be reviewed before a module is unlocked.

### Final architecture hardening — 5 Desember 2026

- `member-account.js` was replaced by `member-dashboard.js`; member profile, statistics, transaction history, and withdrawal state now belong to the Member Dashboard factory.
- Agent status, business mode, referral vouchers, commission summaries, and commission history now belong to `agent-referral.js`.
- The Customer Support widget now lives at `public/js/modules/customer-support.js`.
- Financial Reporting is now a separate module; its Admin client and API handler live under `src/modules/financial-reporting`, while App Router files are thin adapters. `MonthlyOperatingExpense` ownership moved out of Admin Console.
- Login/registration startup only loads data from enabled modules. Direct article/news detail links, PDF reader entry, and checkout continuation also verify the owning module.
- The Admin Structure page now shows each module's database models, ownership status, and declared consumers. Test labels reflect the registered test status rather than a static placeholder.
- `.env.example` is sanitized and includes placeholders for the server configuration used by auth, OAuth, AI, workers, SMTP, Supabase, and Midtrans. A CI check rejects tracked real environment files.
- CI currently passes module registry validation, TypeScript, Prisma validation, ESLint, and production build on the development branch.
- Release risk R-006 remains open: the full dependency audit reported 12 vulnerabilities (1 critical, 4 high, 7 moderate); the production-only audit still reports 5 (4 high, 1 moderate), including Prisma 6.19.0 and Next.js 15.5.28. The Prisma fix offered by npm audit is a major upgrade to Prisma 7.10.1, so it requires a separate migration plan and transaction regression before applying. Do not claim release readiness until affected packages are reviewed and remediated.
