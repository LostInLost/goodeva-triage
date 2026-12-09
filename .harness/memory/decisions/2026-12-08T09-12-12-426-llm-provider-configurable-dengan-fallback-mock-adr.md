---
title: "LLM provider configurable dengan fallback mock (ADR-013)"
type: decision
summary: "LLM provider kini configurable: OpenAI-compatible provider + factory env (openai/openrouter/gemini), fallback mock bila key/model kurang, tanpa max_tokens; token usage belum dipersist."
tags: ["ai-usage", "ai-decision", "backend", "llm", "goodeva"]
source: "implementasi commit df8656c"
confidence: high
scope: project
created_at: "2026-12-08T09:12:12Z"
updated_at: "2026-12-08T09:12:12Z"
---

ADR-013 (commit `df8656c`): LLM provider sekarang configurable, bukan lagi hardcode mock.

- `OpenAiCompatibleProvider`: POST `{base}/chat/completions`, Bearer key, `temperature: 0`, timeout via `AbortSignal.timeout`, tanpa `max_tokens` (model reasoning bisa menghabiskan budget dan mengembalikan content kosong).
- Prompt: pesan pelanggan di pesan user sebagai data terdelimit (`"""`), bukan di system prompt; repair message membawa output invalid sebelumnya.
- Factory `createLlmProvider`: `mock` default; `openai`/`openrouter`/`gemini` pakai base URL default masing-masing (`https://api.openai.com/v1`, `https://openrouter.ai/api/v1`, `https://generativelanguage.googleapis.com/v1beta/openai`), `LLM_BASE_URL` override. Key/model/base URL tidak lengkap → warning + mock agar worker tetap boot.
- Env baru: `LLM_TIMEOUT_MS` (default 20000).
- Konsekuensi/di luar scope: token usage belum dipersist (belum ada kolom di `triage_results`); perlu migration terpisah kalau mau metrik biaya. Test provider/factory memakai `fetch` palsu, tidak ada panggilan nyata.

Default `LLM_PROVIDER=mock` tetap membuat `docker compose up` offline dan tanpa key.