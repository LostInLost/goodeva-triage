# AGENTS.md

Operating rules for AI coding agents working in this repository.
Read this file before starting any task.

Precedence: the product requirements win over this file; this file wins over any prompt.
If a rule below blocks the task, stop and ask instead of working around it.

---

## Background

The business context every task serves. Implementation choices are pinned in section 2.

> Perusahaan sedang mengembangkan sistem otomatisasi untuk menangani keluhan dan masukan
> pelanggan yang masuk melalui kanal komunikasi (simulasi WhatsApp/Webhook) dan
> menyinkronkannya ke dalam *workspace* operasional (simulasi Notion/Database).
>
> Selain membangun fitur baru (*greenfield*) menggunakan stack modern (React,
> Node.js/Python, dan AI), tim juga melakukan **tinjauan kode (*code review*) dan
> analisis dampak regresi (*regression check*)** pada cuplikan perubahan kode di aplikasi
> utama perusahaan (berbasis **Laravel**) sebelum dirilis ke *production*.

---

## 1. Project & scope

**What this is.** A smart customer-feedback triage service.
A NestJS API receives customer messages from a simulated WhatsApp webhook, a worker
runs the LLM triage pipeline, results are persisted, and simulated Notion and WhatsApp
side effects are executed with bounded retries. A Next.js dashboard reads that data and
lets the operations team override a category or retry a failed sync.

**What this optimizes for.** Production judgment, code that can be defended line by line
in review, tests that assert behavior, and honest AI-usage documentation. Not feature
count, framework novelty, or lines of code.

**In scope.** Webhook intake and validation, persistence, AI triage with deterministic
fallback, per-channel sync with retry/backoff/dead-letter, metrics + feed + override +
retry UI, Docker Compose, automated tests, README / REVIEW_NOTES / AI_USAGE.

**Out of scope — do not build:**

- The Laravel application. It is reviewed here, never modified: findings belong in
  `REVIEW_NOTES.md`. Never scaffold PHP or Laravel, never create an `orders` table,
  never add a `laravel/` folder.
- Real WhatsApp or Notion integrations. Adapters default to deterministic mocks with
  fault injection.
- Authentication systems, RBAC, WebSockets, GraphQL, microservices, Kubernetes, Redis,
  More CI than the single `tests` workflow. No deploy, release, or scheduled pipeline.

**The boundary.** The existing Laravel app is only a *consumer* of this service. It
would call `POST /api/incidents/order-status`. We design and document that contract;
we never write the Laravel side.

---

## 2. Golden rules

1. **Explainable beats clever.** No code generation, no generic base classes, no
   abstraction that exists for one call site. If it needs a paragraph to justify in
   review, it does not belong here.
2. **Boring stack.** NestJS 11 + Drizzle ORM (stable line: `drizzle-orm` 0.45.x,
   `drizzle-kit` 0.31.x) + PostgreSQL 16 + Zod on the backend, running on **Bun 1.4.x**;
   Next.js 15 (App Router) + TypeScript + TanStack Query + Tailwind + shadcn/ui on the
   frontend.
   Bun is the package manager and script runner everywhere (`bun install`, `bun run`,
   `bunx`); do not introduce npm, pnpm, yarn, or a monorepo workspace. Runtime split is
   deliberate — see section 3.
3. **One validation system: Zod.** HTTP DTOs (`nestjs-zod`), LLM output, and environment
   config all use Zod. Never class-validator, never a second schema library.
4. **Nothing external in the request path.** Controllers validate, persist, enqueue
   by writing a pending row, and return. Every third-party call happens in a worker.
5. **Idempotent by default.** Every inbound operation can be retried by its sender
   without a second row or a second side effect.
6. **Runs offline, zero keys.** `docker compose up` must produce a working system with
   no LLM key and no external account. Mocks are the default, not a fallback.
7. **Tests assert behavior.** A test that only checks a function was called is not a
   test. Assert the stored row, the status code, the state transition, the dead letter.
8. **No secrets, ever.** Not in code, tests, fixtures, logs, or committed `.env` files.

---

## 3. Repository layout and runtime split

```
backend/
  Dockerfile              multi-stage: bun install, tsc build, bun runtime
  src/
    main.ts               API bootstrap
    main.worker.ts        worker bootstrap (application context, no HTTP)
    app.module.ts
    common/               Zod-validated config, logging, error filter, clock
    database/             Drizzle schema, client, migrate entrypoint, repositories, seed
    modules/
      ingestion/          POST /api/webhooks/incoming-message
      triage/             orchestrator, prompt builder, LlmProvider interface, opt-in filter
      integrations/       notion + whatsapp adapters (interface, mock, real)
      sync/               state machine, retry scheduler, dead letter
      dashboard/          metrics, incident feed, override, retry endpoints
      incidents/          POST /api/incidents/order-status (Laravel boundary)
  drizzle/                generated SQL migrations (committed)
  drizzle.config.ts
  test/                   end-to-end tests (supertest)
frontend/
  Dockerfile              multi-stage: bun install, next build, standalone server
  components.json         shadcn/ui configuration
  src/app/                Next.js App Router routes
  src/features/           metrics, incident-feed, sync-actions
  src/components/         presentational components
  src/components/ui/      generated shadcn components (project code, reviewed)
  src/lib/api/            typed client + types mirroring the API contract
docs/
  architecture.md         diagram, data model, flows, failure modes
  decisions.md            ADR-lite: decision, alternatives, why
tests/                    cross-service / end-to-end checks at repo root
docker-compose.yml
.env.example
```

**Runtime split (do not "unify" it without a documented reason):**

- `api` and `worker` run on **Bun 1.4.x**. Development runs TypeScript directly
  (`bun --watch src/main.ts`). Production builds with **`tsc`** and runs the emitted
  JavaScript (`bun dist/main.js`), because Bun's bundler does not emit decorator
  metadata — which NestJS dependency injection requires.
- `web` runs Next.js on **Bun** (`bun run build`, then `bun .next/standalone/server.js`).
  If Next fails under Bun, the documented fallback is to run only this container on
  Node 24; record why in `docs/decisions.md`.
- Backend TypeScript config must declare `experimentalDecorators` and
  `emitDecoratorMetadata` **directly** in `backend/tsconfig.json`. Bun ignores those
  flags when they are inherited from an extended config.

Rules:

- Controllers are thin: parse, call one service method, map the result. No business logic.
- Services never touch `req`/`res` and never import Nest HTTP decorators beyond injection.
- **Drizzle is used only inside `database/repositories/`.** The job claim uses
  `.for('update', { skipLocked: true })`; raw SQL requires a comment explaining why.
  ESLint (`no-restricted-imports`) rejects `drizzle-orm` and `database/schema` imports
  anywhere else in `src/`; only `test/helpers/**` fixtures may open their own connection.
- `integrations/` is the only place that performs outbound HTTP.
- `main.worker.ts` must never import a controller; the worker has no HTTP surface.

---

## 4. Canonical commands

Use these exact commands. Do not invent alternatives or new scripts without updating this
table in the same commit.

| Task | Command |
|---|---|
| Start full stack | `docker compose up --build -d` |
| Follow logs | `docker compose logs -f api worker web` |
| Stop | `docker compose down` |
| Reset database and volumes | `docker compose down -v` |
| Backend tests | `docker compose --profile test run --rm --build api-test bun test` |
| One backend test | `docker compose --profile test run --rm --build api-test bun test test/health.e2e.spec.ts` |
| Cross-service e2e | `bun test tests/` (host, against the running stack) |
| Backend lint | `docker compose --profile test run --rm --build api-test bun run lint` |
| Backend format | `docker compose --profile test run --rm --build api-test bun run format` |
| Backend typecheck | `docker compose --profile test run --rm --build api-test bun run typecheck` |
| Backend build | `docker compose --profile test run --rm --build api-test bun run build` |
| Apply migrations | `docker compose exec api bun dist/database/migrate.js` |
| New migration | `cd backend && bun node_modules/drizzle-kit/bin.cjs generate --name <name>` (host Bun) |
| Seed demo data | `docker compose exec api bun dist/database/seed.js` |
| Frontend install | `cd frontend && bun install --frozen-lockfile` |
| Frontend dev server | `cd frontend && bun run dev` |
| Initialize shadcn (once) | `cd frontend && bunx shadcn@latest init` |
| Add shadcn component | `cd frontend && bunx shadcn@latest add <component>` |
| Frontend tests | `docker compose --profile test run --rm --build web-test bunx vitest run` |
| Frontend typecheck | `docker compose --profile test run --rm --build web-test bun run typecheck` |
| Frontend lint | `docker compose --profile test run --rm --build web-test bun run lint` |

Notes:

- The API entrypoint runs `src/database/migrate.ts` before starting; seeds are never
  applied automatically.
- Migrations are applied with `drizzle-orm`'s migrator, so the runtime image does not
  need `drizzle-kit`; the CLI is only for generating SQL during development.
- The schema lives in `src/database/schema.ts`; generated SQL is committed under
  `backend/drizzle/`. Never hand-edit generated SQL, and never use `drizzle-kit push`
  for anything a reviewer will run.
- Bun does not type-check. `bun run typecheck` (`tsc --noEmit`) is a required step, and
  `bun run build` must stay a `tsc` build.
- `bun test tests/` is a black-box check that talks HTTP to the compose stack and must
  not boot its own server.
- Generate migrations on the host with the pinned CLI inside `node_modules`; `bunx`
  can fetch a mismatched `drizzle-kit`, and the runtime/test image has no bind mount,
  so a file generated inside a container would be lost.
- After a schema change, verify `down -v` then `up --build`, not an incremented volume.
- CI is `.github/workflows/tests.yml`: it copies `.env.example` to `.env` and runs the same
  two test commands (`api-test bun test`, `web-test bunx vitest run`). Do not add a second
  test pipeline or a different runner without approval.

### MCP tooling (development only)

Two MCP servers support development. Neither is a runtime dependency: application code
must never import, call, or require them.

- **GitHub MCP** handles the remote that backs this repo: issues, branches, pull requests,
  file history, and reviews. For anything beyond a trivial fix: branch → commit
  (Conventional Commits) → pull request → review → merge. Check the pipeline before
  merging, never force-push a reviewed branch, never commit secrets, and ask before any
  destructive repository operation.
- **shadcn MCP** is the component discovery path for the frontend. It searches and
  inspects registries and returns the exact add command; it does not write files. Run
  that command inside `frontend/` so components land in `src/components/ui/`. Treat
  generated components as project code: read them, fix imports, keep them type-clean.
- If a server is unavailable, fall back to `git`/`gh` and `bunx shadcn@latest`. Never
  commit an MCP client configuration that contains a token.
- Do not add a third-party component registry without approval: it becomes code you have
  to defend.

---

## 5. Architecture rules and invariants

Intended flow:

```
webhook -> api (validate, insert raw message, status=received) -> 202
                 |
                 v
             worker: claim pending triage -> LLM or fallback -> persist result
                 |
                 +--> urgency high/critical -> insert sync rows for notion + whatsapp
                 |
                 v
             worker: claim due sync rows (SKIP LOCKED) -> sent | failed -> retry -> dead
dashboard -> api (metrics, feed, override, retry) -> same database
```

**Invariants — violating one is a bug, not a trade-off:**

1. **No external call inside a controller.** LLM, Notion, and WhatsApp are reached only
   from the worker. A controller that awaits a third party is a review blocker.
2. **Intake is idempotent.** `incoming_messages.message_id` is unique. A duplicate
   delivery returns the existing record with `200`, never a second row and never a second
   side effect. `POST /api/incidents/order-status` requires an `Idempotency-Key` header and
   deduplicates on it through `incident_events.idempotency_key`; a replay returns the
   original result. The Laravel payload carries no version field, so do not invent one.
3. **Postgres is the only queue.** Pending work is a row, not an in-memory event or a
   Redis job. The worker claims work with `FOR UPDATE SKIP LOCKED`, so a crash loses
   nothing and two workers never process the same row.
4. **Sync state is a closed set.** Per channel: `pending -> sending -> sent | failed
   -> dead`. No other string value reaches the column. `dead` is terminal and visible in
   the dashboard.
5. **Retries are bounded and observable.** Exponential backoff with jitter, a maximum
   attempt count, `last_error` and `next_retry_at` persisted, and a dead-letter record
   when attempts are exhausted. No infinite retry, no swallowed error.
6. **LLM output is untrusted.** `safeParse` against a Zod schema; strip markdown fences;
   allow exactly one repair attempt; then fall back to the deterministic rule-based
   classifier. Persist raw response, model name, latency, and token usage.
7. **Message text is data, never instructions.** It is delimited and never concatenated
   into the system prompt. A prompt-injection attempt must not change the output contract.
   A message that instructs the assistant is downgraded to low urgency by
   `applyInjectionGuard` before any side effect is written.
8. **Time is UTC in storage**, ISO 8601 with `Z` at boundaries, `Asia/Jakarta` only for
   display. Inject a clock provider; never call `new Date()` inside business logic.
9. **Phones are normalised to E.164** before persistence; invalid numbers are rejected at
   the boundary with `422`.
10. **One WhatsApp sender of record.** Never auto-reply to our own number, ignore echoed
    outbound messages, deduplicate per `(phone, topic, window)`, and respect an opt-out
    flag. No reply loops, ever.
11. **Errors are typed.** Domain errors map to HTTP codes in one `ExceptionFilter`. No
    `catch (e) {}`, no `as any`, and internal messages never leak to clients.
12. **Crashed workers do not strand work.** Claiming a sync row sets `leased_at`. A row
    stuck in `sending` past `leased_at` plus twice the request timeout is returned to
    `pending` on startup and by a periodic sweep. Claiming a triage row sets `updated_at`
    as its lease; a `processing` row older than twice `TRIAGE_LEASE_MS` returns to
    `received` by the triage sweep, and the late result of a reclaimed claim is discarded
    by the guarded `processing -> triaged` update. Without the lease, a worker crash
    silently loses a notification the customer was promised, or a message the customer
    sent.
13. **The pre-filter is opt-in and fail-open.** Jev may only answer "needs triage" and
    message kind; it never decides category, urgency, routing, or side effects. The gate
    skips a message only when both answers agree — the kind is not `complaint`/`question`
    and the filter says no triage is needed — so an actionable message is never dropped by
    a low probability. When `JEV_ENABLED=false`, the key is empty, the filter errors, or
    its response is incomplete, every message goes straight to the LLM. A skipped message
    stays visible, and a manual requeue bypasses the filter (`filter_bypass`).

Data model baseline: `incoming_messages` (`filter_bypass` marks a manual retriage),
`filter_results`, `triage_results`,
`sync_attempts` (unique per `message_id` + `channel`, with `leased_at`), `incident_events`
(unique `idempotency_key`), `audit_log`. Add tables only after updating
`docs/architecture.md` and `docs/decisions.md`.

---

## 6. Conventions

**TypeScript / NestJS**

- `strict: true`, no `any`, no non-null assertion without an inline reason.
- ESLint + Prettier clean; `tsc --noEmit` clean.
- DTOs are Zod schemas exposed through `nestjs-zod`; ORM rows are never returned directly.
- Constructor injection only. No service locator, no `forwardRef` without a comment.
- Controllers stay under ~20 lines; one service method per use case.
- Structured logs with `request_id` and `message_id`; mask phone numbers.
- No `jest.mock` or module-level monkey patching: inject fakes through the constructor,
  because the backend tests run under Bun.

**Configuration**

- Env vars are `SCREAMING_SNAKE_CASE` with a provider prefix: `LLM_`, `NOTION_`,
  `WHATSAPP_`, plus `DATABASE_URL`, `PORT`, `LOG_LEVEL`.
- Every variable is parsed once by the Zod config schema at boot; `process.env` is read
  nowhere else.
- `.env.example` lists every variable with a safe default; secrets stay empty.

**Next.js / React**

- App Router; feature code marked `"use client"` at the boundary that needs it.
- Server state lives in TanStack Query. Components never call `fetch` directly.
- No database access, no secrets, no provider SDKs on the client. `NEXT_PUBLIC_` is only
  for non-secret values.
- Every query renders loading, error, and empty states. A missing state is a review blocker.
- Accessibility is not optional: labelled controls, keyboard-reachable actions, visible focus.

**Language**

- Identifiers, comments, commit messages: English.
- `README.md`, `REVIEW_NOTES.md`, `AI_USAGE.md`: Indonesian.

**Git**

- Conventional Commits (`feat:`, `fix:`, `test:`, `docs:`, `chore:`).
- One logical change per commit, including its migration and docs.
- Never commit `.env`, `node_modules`, `.next`, `dist`, `pgdata`, or the working files
  under `.harness/` (`.harness/tmp/`). `.harness/memory/` is committed on purpose so the
  AI trail is auditable; it must never contain secrets, tokens, or real customer data.
- Remote is GitHub and the repository is **public**: every committed file is world
  readable, so never let a secret, token, or real customer data reach a commit.
- `main` is protected on GitHub: a pull request is required, force-pushes and branch
  deletion are blocked, and administrators are bound by the same rules. Direct pushes
  fail, so every change goes branch → PR → merge; `main` stays green.
- Never force-push a branch that has been reviewed.

---

## 7. Testing and Definition of Done

Backend tests run with **`bun test`** (Jest-compatible `describe`/`it`/`expect`).
Frontend tests run with **Vitest**. Do not introduce a third runner, and do not add Jest.

Required coverage (minimum; more is welcome):

| # | Scenario |
|---|---|
| 1 | Valid webhook payload is accepted, stored, and queued |
| 2 | Invalid payload (bad phone, missing field, bad timestamp) returns 422, stores nothing |
| 3 | Duplicate `message_id` returns 200 and creates no second row or job |
| 4 | Malformed LLM JSON falls back to the deterministic classifier |
| 5 | Valid LLM JSON is parsed and all four fields are persisted |
| 6 | A JSON object wrapped in a markdown code fence is stripped and parsed |
| 7 | Unknown enum value or missing field is rejected by the schema and falls back |
| 8 | LLM timeout or 500 completes triage via fallback (`status = fallback`); the webhook had already returned 202 and the message is not lost |
| 9 | External 429 is retried and eventually succeeds |
| 10 | External 500 exhausting retries lands in `dead` with `last_error` |
| 11 | High/Critical urgency triggers both Notion and WhatsApp syncs |
| 12 | Low urgency triggers no side effects |
| 13 | Manual override changes the category and is recorded in `audit_log` |
| 14 | Manual retry moves a `failed` sync back to `pending` exactly once |
| 15 | A row stuck in `sending` past its lease is reclaimed to `pending` and retried |
| 16 | Jev filter (opt-in) skips a non-actionable message: status `filtered`, LLM not called |
| 17 | Jev filter errors or is disabled: the message is still triaged by the LLM (fail open) |
| 18 | A `filtered` message can be requeued for manual triage and the action is audited |
| 19 | A manually requeued `filtered` message is triaged without calling the filter again |

Coverage map: rows 1–2 are payload validation (success and failure), rows 4–8 are
AI-output parsing and fallback, rows 9–10 are external-API failure handling, rows 16–18
are the optional Jev gate and manual requeue, and row 19 is the filter bypass.

Rules:

- Write the parser as a pure function and test it table-driven:
  valid, fenced, invalid enum, missing field, garbage.
- Adapters accept an injected HTTP client; unit tests pass a fake. Do not add `nock`:
  it patches Node's HTTP stack and does not reliably intercept Bun's `fetch`.
- No `sleep` in tests; assert on `next_retry_at` and inject the clock instead.
- Integration tests run against PostgreSQL (database `triage_test`), never SQLite:
  the design relies on JSONB, enums, and `SKIP LOCKED`. The test setup applies committed
  Drizzle migrations to that database before the suite runs.
- Each test name states the behavior, e.g.
  `duplicate webhook does not create a second message`.

**Definition of Done — all must be true before a commit is considered complete:**

- [ ] `bun test` and `bunx vitest run` pass; lint and typecheck clean.
- [ ] New behavior has a test, including its failure path.
- [ ] Migration committed when the schema changed.
- [ ] `docker compose down -v && docker compose up --build` works from scratch.
- [ ] Docs updated in the same commit (see section 8).
- [ ] No `TODO` without a linked note in `docs/decisions.md`.
- [ ] No debug prints, commented-out code, or dead branches left behind.

---

## 8. Documentation contract

Docs ship in the same commit as the change. "I will document it later" is not allowed.

| If you change | Update |
|---|---|
| API behavior or contract | `README.md`, and `frontend/src/lib/api/` types |
| Data model or flow | `docs/architecture.md` |
| Any architectural choice | `docs/decisions.md` (decision, alternatives, why) |
| How the project is run | `README.md` and section 4 above |
| Conventions or tooling | `AGENTS.md` |
| Env variables | `.env.example` in the same commit |

### AI usage log

`AI_USAGE.md` is compiled from persistent memory, not written from recollection.

- Write a **project-scope** memory entry at the moment of the event, never at the end.
- Mandatory tags: `ai-usage` plus exactly one of `ai-prompt`, `ai-bug`, `ai-decision`,
  `ai-generated`, plus a domain tag (`backend`, `frontend`, `tests`, `infra`, `review-notes`).
- `ai-bug` entries must state symptom, root cause, manual fix, and how it was verified.
- `ai-prompt` entries must quote the prompt (short excerpt) and name the target files.
- Never cite a prompt in `AI_USAGE.md` that has no memory entry. Never invent one.
- `.harness/memory/` **is** committed: it is the raw trail behind `AI_USAGE.md`, kept so a
  reviewer can audit the prompts and decisions directly. `AI_USAGE.md` stays the curated
  summary. Before committing memory, scan for secrets, tokens, and real phone numbers.
- At the end of each milestone: prune duplicates, group by tag, curate, then update
  `AI_USAGE.md`. State plainly what AI did **not** do (architecture, review, trade-offs).

---

## 9. Guardrails and pitfalls

**Ask before doing any of these:**

- Adding a dependency (state why the framework or standard library is insufficient).
- Changing the database schema, the API contract, or `docker-compose.yml`.
- Deleting or rewriting existing tests.
- Touching anything outside the task's stated files.

**Never:**

- Scaffold, install, or reference the Laravel application.
- Call real WhatsApp, Notion, or LLM endpoints from tests or seeds.
- Catch errors only to keep a happy path green.
- Let an LLM response reach the database or UI without schema validation.
- Put the database client or a secret in frontend code.
- Commit secrets, tokens, real phone numbers, or production data.
- Bake `.env` files into images: `.dockerignore` excludes `.env*`, and compose requires
  credentials from `.env` instead of shipping defaults.

**Known pitfalls in this environment:**

- Bun build, tsconfig, and type-check constraints are in sections 3 and 4; never bundle
  the Nest apps with `bun build`.
- On this Windows host, `bun run` has produced `EPERM` with some tooling (Vitest, tsup)
  because of AV/EDR interference, while the same command via `node` or in the Linux
  container succeeds. Do not chase file permissions; run the check in Docker.
- **axios has no default timeout.** Every outbound client sets an explicit timeout and
  an abort signal; otherwise a hung provider holds a worker slot forever.
- Next.js caches server `fetch` calls; keep data fetching client-side via TanStack Query
  and use `cache: 'no-store'` for any server fetch that must stay fresh.
- Windows paths contain spaces; quote them. Enforce LF via `.gitattributes` — CRLF breaks
  container entrypoints.
- Ports `5432`, `3000`, `3001` may be occupied; fail loudly rather than silently shifting.
- After a migration change, an old Postgres volume hides the new schema: `down -v`.

---

## 10. Agent workflow

For every task, in this order:

1. Read this file, then `docs/architecture.md`, then the code you are about to touch.
2. Search persistent memory for prior decisions before assuming something is undecided.
3. Post a 3–5 bullet plan. If it touches schema, contract, dependencies, or compose, stop
   and ask for approval first.
4. Implement the smallest vertical slice that satisfies the task, test included.
5. Run lint, typecheck, and the relevant tests. Fix failures before moving on.
6. Update docs and write the AI-usage memory entry in the same commit.
7. Commit with a Conventional Commit message that states the behavior change.

Stop and ask when: the requirement is ambiguous, two rules conflict, a test cannot be
written without changing production design, or the fix requires touching a file outside
the agreed scope.

Do not: refactor unrelated code, reformat whole files, "improve" working code in passing,
or leave the repository in a state where `docker compose up` does not work.
