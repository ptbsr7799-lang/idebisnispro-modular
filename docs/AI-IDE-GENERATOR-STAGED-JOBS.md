# AI IDE GENERATOR — staged analysis worker

This feature runs the Business Blueprint in four Gemini stages and stores every completed stage in `BusinessToolAnalysisJob`. A final deterministic merge writes the existing `BusinessToolWorkspace` record, so the report reader and history remain compatible.

## Server environment

Add this server-only variable to the Next.js hosting environment:

- `AI_ANALYSIS_WORKER_SECRET`: a long random secret. Do not prefix it with `NEXT_PUBLIC_` and do not commit it.

Generate a value locally with Node.js:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Set exactly the same value in Supabase Vault in the next section.

## Configure Supabase Cron

The app must be deployed and reachable over HTTPS before scheduling the worker. Enable the `pg_cron`, `pg_net`, and Vault extensions in the Supabase project if they are not already enabled.

Replace the two placeholders below with the deployed application origin (no trailing slash) and the exact `AI_ANALYSIS_WORKER_SECRET` value configured on the Next.js server. Run this SQL once in the Supabase SQL Editor:

```sql
select vault.create_secret('https://YOUR-DEPLOYED-APP-DOMAIN', 'idebisnispro_app_url');
select vault.create_secret('YOUR_AI_ANALYSIS_WORKER_SECRET', 'idebisnispro_ai_worker_secret');

select cron.schedule(
  'idebisnispro-ai-analysis-worker',
  '* * * * *',
  $$
    select net.http_post(
      url := (select decrypted_secret from vault.decrypted_secrets where name = 'idebisnispro_app_url')
        || '/api/internal/ai-analysis/worker',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'x-ai-worker-secret',
        (select decrypted_secret from vault.decrypted_secrets where name = 'idebisnispro_ai_worker_secret')
      ),
      body := '{}'::jsonb,
      timeout_milliseconds := 120000
    );
  $$
);
```

The scheduled worker claims at most one due stage per minute. It uses a lease/lock so overlapping invocations cannot process the same stage concurrently. If the member closes the page, Cron continues processing. If the page is open, the authenticated member endpoint can also advance the same job.

## Verify the schedule

```sql
select jobid, jobname, schedule, active
from cron.job
where jobname = 'idebisnispro-ai-analysis-worker';
```

After a job has been queued, inspect HTTP responses:

```sql
select id, status_code, error_msg, content, created
from net._http_response
order by created desc
limit 20;
```

To pause the schedule:

```sql
select cron.unschedule('idebisnispro-ai-analysis-worker');
```

## Data and points behavior

- Points are deducted once when the job is created, using the existing free-first bucket order.
- Each of the four Gemini stage results is persisted before the next stage begins.
- Stage retries do not debit additional points and do not repeat completed stages.
- The final merge is deterministic and saves into the existing workspace table.
- A terminal failure refunds the original free/purchased split once; `refundedAt` is the idempotency guard.
- The job table has RLS enabled and is intended to be accessed only by the server-side Prisma connection. Do not expose it through a browser Supabase client or add public policies.
