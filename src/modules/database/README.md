# Database & Storage Module

## Responsibility

Owns shared Prisma client access, PostgreSQL connectivity, Supabase server-side storage access, and the logical ownership registry for database models.

## Server-only boundary

- Prisma client is exported from `server/prisma.ts`.
- Supabase service-role client and bucket constants are exported from `server/supabase-admin.ts`.
- Both implementations import `server-only`; they must never be imported by browser/client components.
- The Supabase service-role key is read only from server environment variables. Never rename it to a `NEXT_PUBLIC_*` variable or expose it through public configuration.
- Legacy `src/lib/prisma.ts` and `src/lib/supabase-admin.ts` are compatibility re-exports only; new module code must import from `@/modules/database/server`.

## Model ownership

`model-ownership.ts` maps every tracked Prisma model to one logical owner and lists cross-module consumers. An owner assignment does not mean a table is physically isolated. Shared models remain protected from disable/removal until their consumers are migrated and verified.

The shared Prisma schema and migration history are platform-level assets. A feature module must not independently delete or rewrite shared models or migrations.

## Release gates

Automated checks verify server-only markers, prevent service-role public environment variables, and validate model-owner/consumer references against the module registry.

Production database connection, schema migration compatibility, backup/restore, RLS behavior, and data integrity remain environment-dependent integration tests. This module remains `legacy-integrated` until those tests and safe data ownership isolation are complete.
