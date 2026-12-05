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
