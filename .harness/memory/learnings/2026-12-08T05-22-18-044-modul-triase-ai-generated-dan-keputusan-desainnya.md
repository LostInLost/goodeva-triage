---
title: "Modul triase (AI-generated) dan keputusan desainnya"
type: learning
summary: "Modul triase AI-generated: parser JSON+fence, fallback regex, provider interface + mock, claim SKIP LOCKED dengan status processing, worker polling, dan 15 test terkait."
tags: ["ai-usage", "ai-generated", "backend", "triage", "goodeva"]
source: "implementasi Fase 2"
confidence: high
scope: project
created_at: "2026-12-08T05:22:18Z"
updated_at: "2026-12-08T05:22:18Z"
---

Modul triase Fase 2 yang dihasilkan AI:

- `triage.schema.ts` — Zod enum category/sentiment/urgency + summary 1..500.
- `triage.parser.ts` — strip code fence (```json ... ```), JSON.parse, safeParse; hasil `{success,data}` atau `{success:false,reason}`.
- `triage.fallback.ts` — klasifikasi deterministik berbasis regex; BUG_HARD (force close/crash/error) diprioritaskan di atas BILLING agar crash saat bayar tetap `bug`; urgency critical untuk crash/login gagal/data hilang.
- `llm/llm-provider.ts` — interface + token `LLM_PROVIDER`; `MockLlmProvider` mengembalikan JSON dari classifier.
- `triage.service.ts` — panggil provider, parse, satu repair dengan `previousInvalidOutput`, fallback, simpan `source`/`model`/`latency_ms`/`raw_response`; error DB → `markFailed` + rethrow.
- `triage.repository.ts` — `claimNext()` transaksi `FOR UPDATE SKIP LOCKED` + status `processing`; `saveResult()` transaksi insert+update; `markFailed()`.
- `triage.worker.ts` — polling setTimeout tanpa overlap, `start()/stop()`, interval dari `TRIAGE_POLL_MS`.
- Migrasi `0001_triage_processing.sql` menambah enum `processing`.

Test: 5 parser, 5 fallback, 5 triage e2e (valid, fenced, dua invalid→fallback, provider throw→fallback, enum invalid→repair). Provider palsu disuntik lewat `overrideProvider(LLM_PROVIDER)`.

Ditinjau manual: transaksi claim, urutan fallback, dan tidak ada network call di test.