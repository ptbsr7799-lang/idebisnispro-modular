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

Next migration targets: authentication/session, payments/transactions, ebook catalog/checkout, member dashboard, referral/commission, marketing kit, and business tools. Cross-cutting database and server authorization boundaries must be designed before implementing runtime disable/removal.


### Frontend extraction update — 5 Desember 2026

Runtime factories now also exist for:

- `authentication` — login, registration, OTP, reset password, logout, referral capture/link.
- `ebook-catalog` — catalog, dynamic storefront, ebook details, reviews, and analytics.
- `member-library` — free claims, library collection, favorites, hide/restore.
- `member-account` — member stats, referral, vouchers, profile, commission history, withdrawals.
- `payments` — order history, checkout, QRIS manual proof, and Midtrans handoff.
- `marketing-kit` — marketing assets and generated sharing material.
- `business-tools` — business tool catalog and member entitlement loading.

The member/account state that was previously adjacent to ebook state has been reassigned to its own factories. The article/news/forum factories remain composed directly by the application shell. Every runtime factory is included in the Node VM contract check and must be loaded before `public/js/app.js`.

The next blocking milestone is not more frontend file splitting: it is server/API ownership, centralized module enablement, authorization guards, and integration tests. Do not mark any module as removable/disableable before these server and data boundaries are proven.


### Runtime safety framework — 5 Desember 2026

Implemented:
- Persistent `ProjectModuleSetting` table and Prisma model.
- Admin-only read/update API plus public enabled-module manifest.
- Dependency-aware disable eligibility and environment check for the Supabase service-role guard.
- Central Next middleware for registered API and page paths, including shared `template.html?view=...` views.
- Frontend runtime filters header and dashboard menus after loading the enabled-module manifest.
- Registry check now requires explicit ownership for every API route file; the two module-manifest endpoints are intentionally exempt.

Still locked:
- `news-publishing` is the first module marked `modularized` at 100%; its API logic is module-owned, its UI/API routes are guarded, and the `News` model has exclusive logical ownership.
- The other 18 modules remain `legacy-integrated` and locked. Their models still have shared or legacy ownership status.
- The News toggle requires the `ProjectModuleSetting` migration and both `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` on the server. The table has RLS enabled and no client-facing policies.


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

This establishes service ownership without forcing simultaneous rewrites of every route handler. The next backend step is to move route-specific business logic into these module services and leave App Router files as thin adapters.


### First completed module: News

The public and admin News API handlers were moved into `src/modules/news-publishing/server/`; the Next.js route files now only re-export the module handlers. The News page paths and shared template view are covered by the central middleware. The News model is the first record marked `isolated` in the logical ownership manifest. Its dependency on Content Publishing is explicit for related-article rendering.

The automated CI checks validate its factory contract, API adapters, route ownership, middleware mapping, model ownership, and disable eligibility. Real browser flows and laptop regression still remain a release gate before production use.
