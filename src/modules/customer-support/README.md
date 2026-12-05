# Customer Support Module

## Ownership

This module owns the public help widget, support chat API, support conversations, knowledge articles, and administrator support workflows.

## Frontend boundary

- Public widget: `public/js/modules/customer-support.js`
- Script registration: `public/template.html`
- Runtime gate: the widget checks the public project-module manifest before creating its DOM surface.

The widget is self-contained and does not participate in the Alpine dashboard factory because it owns a separate floating DOM surface. It must remain hidden when Customer Support is disabled or when module status cannot be verified.

## Server boundary

Implementations are owned under `src/modules/customer-support/server/`:

- `support-chat-api.ts`: public/member support conversation operations.
- `admin-conversations-api.ts`: administrator conversation review and handoff.
- `admin-knowledge-api.ts`: knowledge-base management.
- `chat-ai.ts`: answer generation using the configured AI Provider.

Next.js App Router files are adapters only. Session checks and administrator-position authorization stay in the owned server handlers.

## Data and dependencies

Support conversation and knowledge models are assigned to Customer Support in `src/modules/database/model-ownership.ts`. AI Provider is an explicit dependency for AI-assisted responses. Authentication and Database are foundational dependencies.

## Validation

Run:

```bash
npm run modules:check
npm run lint
npx tsc --noEmit
npm run build
```

Conversation privacy, member identity, administrator authorization, handoff behavior, and widget disable/manifest-failure behavior require browser and integration regression tests before release.
