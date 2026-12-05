# Payments Module

## Responsibility

Owns checkout order creation, order status and payment submission, QRIS/manual-payment proof uploads, Midtrans notifications, scheduled order expiry, administrator payment verification/rejection, and member transaction history.

## Runtime boundaries

- Next.js App Router files under `src/app/api/orders`, `src/app/api/webhooks`, `src/app/api/cron/expire-orders`, `src/app/api/admin/orders`, and `src/app/api/member/transactions` are thin adapters only.
- Handler implementations live under `src/modules/payments/server/routes`.
- Shared database access is imported from `@/modules/database/server`.
- Session and member authorization are imported from `@/modules/authentication/server`.
- Shared bonus-policy reads are imported from `@/modules/referral-policy/server`; Payments does not own referral rates or bonus rules.
- Payment proof storage uses the Database & Storage module's Supabase server adapter.
- The module must not import compatibility wrappers from `src/lib` or import App Router adapters.

## Owned route handlers

| API route | Module handler |
| --- | --- |
| `/api/orders` | `server/routes/orders.ts` |
| `/api/orders/[orderId]/payment` | `server/routes/orders/[orderId]/payment.ts` |
| `/api/orders/[orderId]/manual-payment` | `server/routes/orders/[orderId]/manual-payment.ts` |
| `/api/webhooks/midtrans` | `server/routes/webhooks/midtrans.ts` |
| `/api/cron/expire-orders` | `server/routes/cron/expire-orders.ts` |
| `/api/admin/orders` | `server/routes/admin/orders.ts` |
| `/api/admin/orders/verify` | `server/routes/admin/orders/verify.ts` |
| `/api/admin/orders/reject` | `server/routes/admin/orders/reject.ts` |
| `/api/member/transactions` | `server/routes/member/transactions.ts` |

The module barrel exports these handlers from `server/routes/index.ts`.

## Dependencies and data ownership

- Required dependencies: Authentication & Session, Database & Storage, and Referral Policy.
- Payments owns the payment lifecycle and transaction records, but not user identity, ebook entitlements, or referral policy.
- Ebook checkout and entitlement workflows remain cross-module integration points and must be tested together before release.
- Do not disable or remove Payments while active orders, payment callbacks, transaction history, or dependent ebook entitlements still rely on it.

## Verification status

The automated module check verifies that each listed App Router endpoint delegates to its module-owned handler, that adapters remain thin, that the route barrel exports all handlers, and that server handlers do not import legacy `src/lib` wrappers.

This source-level boundary check is not a substitute for real transaction tests. Checkout creation, QRIS proof upload, Midtrans signature verification and replay handling, duplicate callbacks, expiry jobs, administrator verification/rejection, and member transaction authorization remain release-gate integration/security/regression tests. The module therefore remains `legacy-integrated` and must not be reported as fully modularized.
