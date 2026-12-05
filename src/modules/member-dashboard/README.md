# Member Dashboard Module

## Ownership

This module owns the authenticated member dashboard experience: member profile/settings, member statistics, withdrawal requests and history, and transaction history.

## Frontend boundary

- Factory: `public/js/modules/member-dashboard.js`
- Composition root: `public/js/app.js`
- Script registration: `public/template.html`
- Contract validation: `scripts/check-module-registry.mjs`

The factory owns its form state, loading/error states, transaction pagination, and withdrawal modal state. The application shell composes the factory; it should not own member profile or withdrawal feature state.

## Server boundary

API implementations live below `src/modules/member-dashboard/server/routes/`. The App Router endpoints are adapters and must preserve the existing authentication and role checks.

Owned routes include member settings, member statistics, member withdrawals, and administrator withdrawal review.

## Data and dependencies

This module depends on Authentication, Database, and Public Site. User identity, financial records, entitlements, and order data are still shared in the existing Prisma schema. The ownership map in `src/modules/database/model-ownership.ts` is the source of truth for model ownership and consumers.

Member Dashboard is not independently disableable while it is the parent frame for member feature views or while shared financial/identity data dependencies remain.

## Validation

Run:

```bash
npm run modules:check
npm run lint
npx tsc --noEmit
npm run build
```

Profile update, session restoration, withdrawal submission/review, and transaction-history behavior require browser and test-database regression checks before release.
