# Agent & Referral Module

## Ownership

This module owns the agent/referral experience: agent status and packages, referral summaries, commission history, bonus vouchers, bonus settings, and yearly royalty operations.

## Frontend boundary

- Factory: `public/js/modules/agent-referral.js`
- Composition root: `public/js/app.js`
- Script registration: `public/template.html`
- Contract validation: `scripts/check-module-registry.mjs`

The factory owns referral and voucher state, agent status/business mode state, and commission summary/history state. It exports the existing method names consumed by the member dashboard so the UI contract remains stable while implementation ownership moves out of the member-account factory.

## Server boundary

All module-owned API handlers live below `src/modules/agent-referral/server/`. The Next.js App Router files are adapters and should not contain business logic.

Owned route groups:

- Agent status, package and order endpoints.
- Referral overview.
- Member commission and commission history.
- Member bonus voucher operations.
- Admin bonus settings and yearly royalty.

The module server entry point is `src/modules/agent-referral/server/index.ts`; route exports are collected in `server/routes/index.ts`.

## Data and dependencies

The Prisma schema remains shared. Models assigned to this module are recorded in `src/modules/database/model-ownership.ts`. Commission, voucher, agent contract, order, and user records still have cross-module consumers, especially Payments, Authentication, and Member Dashboard.

Dependencies are declared in `src/modules/registry.ts`. This module must remain non-disableable while its required data models are shared or while an enabled dependent module still consumes its services.

## Validation

Run:

```bash
npm run modules:check
npm run lint
npx tsc --noEmit
npm run build
```

Live commission calculations, referral eligibility, voucher reservation/redemption, payment interactions, and payout-related regressions require integration testing against a test database before the module can be marked fully modularized.
