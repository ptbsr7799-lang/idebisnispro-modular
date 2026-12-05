# IDEBISNISPRO CODE ANALYSIS

- Project: idebisnispro-v3.05
- Scan: 2026-11-12T12:39:04
- Total files: 108
- Routes: 62
- Findings: 22

## File Types

- .cjs: 1
- .css: 5
- .html: 11
- .js: 2
- .json: 3
- .md: 3
- .mjs: 5
- .prisma: 1
- .ts: 54
- .tsx: 23

## Next.js Routes

- `src/app/admin/articles/page.tsx`
- `src/app/admin/content-filter/page.tsx`
- `src/app/admin/database/[tableName]/page.tsx`
- `src/app/admin/database/page.tsx`
- `src/app/admin/ebook-categories/page.tsx`
- `src/app/admin/ebooks/page.tsx`
- `src/app/admin/financial-reports/page.tsx`
- `src/app/admin/login/page.tsx`
- `src/app/admin/page.tsx`
- `src/app/admin/withdrawals/page.tsx`
- `src/app/admin/yearly-royalty/page.tsx`
- `src/app/api/admin/article-comments/route.ts`
- `src/app/api/admin/articles/route.ts`
- `src/app/api/admin/content-filter-words/[id]/route.ts`
- `src/app/api/admin/content-filter-words/route.ts`
- `src/app/api/admin/database/[tableName]/route.ts`
- `src/app/api/admin/database/tables/route.ts`
- `src/app/api/admin/ebook-categories/route.ts`
- `src/app/api/admin/ebooks/route.ts`
- `src/app/api/admin/ebooks/upload-html/route.ts`
- `src/app/api/admin/financial-reports/route.ts`
- `src/app/api/admin/orders/reject/route.ts`
- `src/app/api/admin/orders/route.ts`
- `src/app/api/admin/orders/verify/route.ts`
- `src/app/api/admin/published-filtered-comments/route.ts`
- `src/app/api/admin/withdrawals/route.ts`
- `src/app/api/admin/yearly-royalty/route.ts`
- `src/app/api/agent/orders/route.ts`
- `src/app/api/agent/packages/route.ts`
- `src/app/api/agent/status/route.ts`
- `src/app/api/articles/[slug]/comments/route.ts`
- `src/app/api/articles/[slug]/like/route.ts`
- `src/app/api/articles/[slug]/route.ts`
- `src/app/api/articles/route.ts`
- `src/app/api/auth/forgot-password/route.ts`
- `src/app/api/auth/login/route.ts`
- `src/app/api/auth/logout/route.ts`
- `src/app/api/auth/me/route.ts`
- `src/app/api/auth/register/route.ts`
- `src/app/api/auth/resend-verification/route.ts`
- `src/app/api/auth/reset-password/route.ts`
- `src/app/api/auth/verify-email/route.ts`
- `src/app/api/ebooks/route.ts`
- `src/app/api/health/db/route.ts`
- `src/app/api/member/commission/history/route.ts`
- `src/app/api/member/commission/route.ts`
- `src/app/api/member/library/[ebookId]/html/route.ts`
- `src/app/api/member/library/[ebookId]/pdf/route.ts`
- `src/app/api/member/library/[ebookId]/progress/route.ts`
- `src/app/api/member/library/route.ts`
- `src/app/api/member/settings/route.ts`
- `src/app/api/member/stats/route.ts`
- `src/app/api/member/transactions/route.ts`
- `src/app/api/member/withdrawals/route.ts`
- `src/app/api/orders/route.ts`
- `src/app/api/referrals/route.ts`
- `src/app/artikel/[slug]/page.tsx`
- `src/app/artikel/page.tsx`
- `src/app/checkout/ebook/[slug]/page.tsx`
- `src/app/ebook/[slug]/page.tsx`
- `src/app/page.tsx`
- `src/app/reset-password/page.tsx`

## Prisma Models

- AgentContract
- AgentPackage
- AgentQuotaLedger
- AgentQuotaReservation
- AgentVoucher
- AgentVoucherUsage
- Article
- ArticleComment
- ArticleLike
- ArticleView
- Category
- Commission
- ContentFilterWord
- Ebook
- EbookCategoryItem
- EbookReadingProgress
- ForumPost
- ForumThread
- MonthlyOperatingExpense
- Order
- OrderItem
- PasswordResetToken
- PendingEmailVerification
- SavedEbook
- User
- Withdrawal
- YearlyRoyaltyDistribution
- YearlyRoyaltyPool

## Prisma Enums

- AgentContractStatus
- AgentContractType
- AgentLevel
- AgentQuotaLedgerType
- AgentQuotaReservationStatus
- AgentVoucherDiscountType
- ArticleCommentStatus
- EbookCategory
- MemberStatus
- NewsCategory
- OrderStatus
- UserRole

## Dependencies

- @prisma/client: ^6.19.0
- @supabase/supabase-js: ^2.118.0
- @tiptap/extension-image: ^3.32.1
- @tiptap/extension-link: ^3.32.1
- @tiptap/extension-placeholder: ^3.32.1
- @tiptap/extension-table: ^3.32.1
- @tiptap/extension-table-cell: ^3.32.1
- @tiptap/extension-table-header: ^3.32.1
- @tiptap/extension-table-row: ^3.32.1
- @tiptap/react: ^3.32.1
- @tiptap/starter-kit: ^3.32.1
- @types/node: ^22.15.30
- @types/react: ^19.1.8
- @types/react-dom: ^19.1.7
- @types/sanitize-html: ^2.16.2
- dotenv: ^18.0.9
- eslint: ^9.28.0
- eslint-config-next: 15.5.6
- next: ^15.5.28
- pdfjs-dist: ^4.10.38
- pg: ^8.23.1
- prisma: ^6.19.0
- react: 19.1.0
- react-dom: 19.1.0
- sanitize-html: ^2.18.1
- typescript: ^5.8.3

## Findings

- [INFO] `public/js/app.js:1537` — console.log ditemukan
- [INFO] `public/js/app.js:1788` — console.log ditemukan
- [INFO] `public/js/app.js:3144` — console.log ditemukan
- [INFO] `public/js/page-loader.js:10` — console.log ditemukan
- [INFO] `public/js/page-loader.js:47` — console.log ditemukan
- [INFO] `public/pdfjs/pdf.min.mjs:25` — TODO ditemukan
- [INFO] `public/pdfjs/pdf.min.mjs:25` — XXX ditemukan
- [INFO] `public/pdfjs/pdf.worker.min.mjs:25` — XXX ditemukan
- [INFO] `public/vendor/pdfjs/pdf.min.mjs:8782` — TODO ditemukan
- [INFO] `public/vendor/pdfjs/pdf.min.mjs:5468` — XXX ditemukan
- [INFO] `public/vendor/pdfjs/pdf.min.mjs:384` — console.log ditemukan
- [INFO] `public/vendor/pdfjs/pdf.min.mjs:389` — console.log ditemukan
- [INFO] `public/vendor/pdfjs/pdf.min.mjs:1106` — console.log ditemukan
- [INFO] `public/vendor/pdfjs/pdf.worker.min.mjs:1257` — XXX ditemukan
- [INFO] `public/vendor/pdfjs/pdf.worker.min.mjs:340` — console.log ditemukan
- [INFO] `public/vendor/pdfjs/pdf.worker.min.mjs:345` — console.log ditemukan
- [INFO] `scripts/create-admin.cjs:29` — console.log ditemukan
- [INFO] `scripts/create-admin.cjs:86` — console.log ditemukan
- [INFO] `scripts/create-admin.cjs:87` — console.log ditemukan
- [INFO] `scripts/create-admin.cjs:88` — console.log ditemukan
- [INFO] `src/app/artikel/[slug]/page.tsx:279` — Periksa keamanan HTML yang dirender
- [INFO] `src/app/ebook/[slug]/page.tsx:486` — Periksa keamanan HTML yang dirender

## Catatan

Analisis ini adalah pemeriksaan statis awal, bukan jaminan bebas bug.
File .env dan folder hasil build tidak dibaca.