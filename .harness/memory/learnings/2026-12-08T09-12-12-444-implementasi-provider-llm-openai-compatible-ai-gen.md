---
title: "Implementasi provider LLM OpenAI-compatible (AI-generated)"
type: learning
summary: "LLM provider AI-generated: provider OpenAI-compatible + factory env, fallback mock, 8 test fake-fetch; total 59 test backend dan smoke test runtime mock lulus."
tags: ["ai-usage", "ai-generated", "backend", "llm", "goodeva"]
source: "implementasi + test"
confidence: high
scope: project
created_at: "2026-12-08T09:12:12Z"
updated_at: "2026-12-08T09:12:12Z"
---

Implementasi LLM provider (AI-generated, commit `df8656c`):

- `triage/llm/openai-compatible.provider.ts`: header auth, body model/messages/temperature, error non-2xx memuat status + 200 char body, error content kosong, model diambil dari respons bila ada.
- `triage/llm/llm-provider.factory.ts`: `createLlmProvider(settings, logger)`; `mock` langsung; provider lain butuh apiKey+model+baseUrl (default per provider); panggil `logger.warn` saat fallback. Logger di-inject agar test mudah.
- `triage.module.ts`: provider `LLM_PROVIDER` jadi factory dengan `ConfigService` (bukan `useClass`).
- `config.schema.ts`: `LLM_TIMEOUT_MS` default 20000; `.env.example` diperbarui (termasuk catatan kontrak OpenAI-compatible).
- Test: `openai-compatible.provider.spec.ts` (payload + auth + data/user delimit, repair, 401, empty) dan `llm-provider.factory.spec.ts` (mock default, default base URL, override, fallback key/model kosong). 8 test baru; total 59 backend.

Pitfall ditemukan: variabel yang di-assign di dalam closure `fetch` palsu dinarrow TS jadi `never` saat diakses setelah `await`; solusinya kumpulkan body di array lalu baca elemen pertama.

Verifikasi: typecheck/lint lulus, 59 test lulus, container api+worker rebuild dan healthy, smoke test webhook memakai default mock → `billing/high`, `model=mock-triage-v1`, `source=llm`.