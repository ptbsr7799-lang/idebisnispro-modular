# IdeBisnisPro Autopilot — Audit Baseline

Audit date: 2026-11-29
Base branch: `v4.04-ai-lokasi-bisnis`
Working branch: `feature/idebisnispro-autopilot-foundation`

## Scope and safety boundaries

This audit covers the existing repository implementation, not a live production transaction rehearsal. No production database was queried or changed. The implementation must preserve existing checkout, referral attribution, commission/bonus formulas, member vouchers, agent vouchers, bundle access, and Marketing Kit behavior.

## Confirmed foundations

- Ebook checkout creates `PENDING_QRIS` orders and persists an order item and its bundle snapshot.
- The order verification endpoint is admin-only and moves eligible orders to `PAID` inside a database transaction.
- Verification is guarded against repeat processing: an already-paid order is rejected, the status update is conditional, and commission rows have a unique constraint on order, recipient, and type.
- Referral and agent commissions are created in the same transaction as the paid transition.
- Bundle feature entitlements are created after payment and use duplicate-safe insertion.
- Member library access is derived from paid order items and bundle snapshots; a paid single ebook or the component ebooks of a paid bundle appear in the library.
- Personal monthly bonus is recalculated with an upsert for the direct referrer, using the existing stored bonus settings.
- Rejected/expired orders release applicable quota reservations and pending package contracts in the existing flows.
- Ebook analytics already record product, buy, and checkout events, with campaign fields available for reporting.

## Gaps that prevent full autopilot today

1. **Payment automation is not yet live-verified.** This branch adds Midtrans Snap and signed webhook processing for ebook orders, AI point purchases, and the member-facing agent-package purchase screen. No live Sandbox transaction or public webhook delivery has been completed. Admin verification remains available.
2. **Expiry endpoint is implemented but not scheduled in hosting.** `POST /api/cron/expire-orders` uses `CRON_SECRET`, expires eligible `PENDING_QRIS` orders and pending point purchases after 24 hours, and releases related reservations. Hosting scheduler configuration and an end-to-end run remain outstanding. `WAITING_ADMIN_VERIFICATION` intentionally remains a human-review queue.
3. **No post-payment buyer/referrer notification was confirmed** in the inspected verification transaction. Notifications should be delivered through an outbox/retry mechanism so email/WhatsApp failures never roll back a paid transaction.
4. **Referral analytics are currently product/campaign analytics, not yet a complete member-level click → checkout → paid → commission funnel.** Existing commission history remains the financial record.
5. **Marketing Kit has a working foundation** (admin assets, member product selection, referral links and share helpers), but automatic content derived from ebook source text, quote-poster generation, short-video templates, and referral PDF lead magnets are not complete.
6. **Admin operations overview is implemented** at `/admin/autopilot` as a read-only summary of payment review, stale orders, pending withdrawals/point purchases, and failed/stuck AI jobs. It still requires role-based laptop verification against real test data.

## Critical external dependency

Dynamic payment and verified notifications require the merchant account, correct Sandbox/Production credentials, a publicly reachable HTTPS webhook URL, and gateway dashboard configuration. Sandbox credentials are available in the developer local environment; the public webhook URL and Production approval remain outstanding. Manual verification must remain available until Sandbox testing passes.

## Implementation in this branch

- Add a read-only admin Autopilot Operations overview. It surfaces queues and exceptions without changing financial state.
- Add Midtrans Snap redirect checkout for paid ebook orders, reusing an existing pending order and persisting the Snap token/redirect URL.
- Add a Midtrans notification endpoint that validates the Signature Secret Key signature, order ID, amount, and IDR currency before processing a successful payment.
- Route verified payments through the existing admin order-verification transaction so ebook access, agent contract activation, voucher consumption, quota, bonuses, and referral commissions retain the existing business rules.
- Keep admin verification available for manual review, late payments, and exceptional business-rule failures.
- Add an additive Prisma migration for Midtrans transaction metadata. The migration is committed but has not been applied to any database.
- Keep all current referral, commission, bonus, and voucher formulas unchanged.

## Current implementation boundary

- The member-facing Midtrans redirect is connected to the paid ebook checkout and agent-package purchase screen.
- AI point package purchases now create Snap payments and credit the purchased point balance exactly once after a valid notification.
- The agent-package purchase screen in `public/pages/agen.html` now creates its order and requests the same Midtrans Snap redirect endpoint.
- Buyer/referrer email or WhatsApp notifications remain future work. The expiry endpoint is implemented, but the hosting scheduler and `CRON_SECRET` are not yet configured or verified.
- GitHub Actions on the current feature head passed Prisma validation, TypeScript checking, and the Next.js production build. No live Sandbox transaction or public webhook delivery has been executed from this environment.

## Required laptop / staging verification

- Admin-only access to `/admin/autopilot`; non-admin users must be rejected.
- Counts match the existing Orders, Withdrawals, Point Purchases, and AI job records.
- The page is read-only; it must not mark orders paid, issue refunds, or alter balances.
- Existing checkout, admin payment verification, ebook library, referral commission, voucher, and bonus regression tests must pass.
- Configure the Sandbox notification URL on a public HTTPS deployment and verify webhook signatures, duplicate delivery, amount/currency mismatch, late payment, failed payment, and refund/chargeback handling. Keep Production credentials disabled until the merchant account is approved and tests pass.
