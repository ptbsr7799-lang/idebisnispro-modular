# Multi-provider AI configuration

This feature allows an administrator to configure Gemini, OpenAI, Anthropic, and OpenAI-compatible providers. Provider API keys are encrypted with AES-256-GCM before storage. The encryption key is server-only.

## Environment setup

Generate a 32-byte key locally:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Set the output as `AI_CREDENTIALS_ENCRYPTION_KEY` in the server environment. It must be exactly 64 hexadecimal characters. Keep a secure backup: encrypted provider credentials cannot be decrypted if this key is lost. Never add this value to a NEXT_PUBLIC variable or commit it.

The existing `GEMINI_API_KEY` remains supported as a compatibility fallback while no provider has been configured and activated in Admin.

## Database migration

Apply the SQL in this folder to the existing Supabase PostgreSQL database using the SQL Editor. It only adds the stage-model audit JSON column and the AIProviderConfig table; it does not drop or rewrite existing records.

After applying and verifying the SQL, run:

```bash
npx prisma generate
npx prisma validate
```

If this migration is tracked by Prisma Migrate, mark it applied only after the SQL has succeeded:

```bash
npx prisma migrate resolve --applied 20261124120000_add_multi_provider_ai
```

Do not run `prisma migrate reset` or `db push --force-reset`.

## Admin workflow

1. Open Admin → Penyedia AI.
2. Add a provider type, display name, model ID, optional HTTPS Base URL, and API key.
3. Save the provider; it remains inactive.
4. Test the saved connection.
5. Activate the provider and set its priority. Multiple active providers are attempted in ascending priority order.
6. Leave API Key blank when editing to keep the existing encrypted key.

Supported provider protocols:
- Gemini generateContent API.
- OpenAI Chat Completions API.
- Anthropic Messages API.
- OpenAI-compatible Chat Completions endpoints.

Compatibility varies by model and host. Some providers may not support JSON response mode or the same token parameters; test the exact model before activating it.

## Operational behavior

- A stage uses the first active provider that returns valid JSON.
- Failed providers are skipped and the next active provider is tried.
- If all providers fail, the stage is retried using the existing job retry policy.
- Completed stages are not repeated.
- The successful provider and model are recorded in `BusinessToolAnalysisJob.stageModels`.
- Points are still deducted once when a job is created; retries do not debit again; terminal refund remains idempotent.
