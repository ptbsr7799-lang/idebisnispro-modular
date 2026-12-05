# Financial Reporting Module

## Ownership

This module owns the Admin financial reporting page, the monthly/annual report API, and operating-expense records.

## Boundaries

- Admin page route: `/admin/financial-reports`
- Client implementation: `client/admin-page.tsx`
- API route: `/api/admin/financial-reports`
- Server implementation: `server/routes/financial-reports.ts`
- App Router files are thin route/page entry points; the API handler is owned by this module.

## Data

- Owned model: `MonthlyOperatingExpense` (isolated).
- Consumed models: `Order`, `Commission`, `Withdrawal`, and `User`.
- Required module providers: Payments, Agent & Referral, Member Dashboard, Authentication, and Database.

The module can be disabled independently once its required integration and financial calculation tests pass. It must not be removed while its expense records remain without an approved archive/migration plan.

## Validation

```bash
npm run modules:check
npm run lint
npx tsc --noEmit
npm run build
```

Browser regression must verify Jakarta timezone month/year boundaries, paid order totals, commission liabilities, paid withdrawals, and operating-expense CRUD.
