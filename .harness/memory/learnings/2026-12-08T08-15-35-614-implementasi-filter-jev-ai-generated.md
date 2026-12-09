---
title: "Implementasi filter Jev (AI-generated)"
type: learning
summary: "Filter Jev AI-generated: provider systemone dengan fetch injectable, factory opt-in, fail-open di service, tabel filter_results, requeue dashboard, dan 10 test baru."
tags: ["ai-usage", "ai-generated", "backend", "frontend", "jev", "goodeva"]
source: "implementasi Fase 5"
confidence: high
scope: project
created_at: "2026-12-08T08:15:35Z"
updated_at: "2026-12-08T08:15:35Z"
---

Implementasi filter Jev (AI-generated):

- `triage/filter/filter-provider.ts` — `FilterDecision` + `TriageFilter` + token `TRIAGE_FILTER`.
- `triage/filter/jev.filter.ts` — POST systemone; questions `needs_triage` (noul) & `message_kind` (choice); `fetchImpl` injectable untuk test; threshold probability >= 0.5; timeout via `AbortSignal.timeout`; error non-2xx dilempar.
- `triage.module.ts` — factory `TRIAGE_FILTER`: null bila flag false atau key kosong (warning), else `JevFilter` dengan baseUrl/model/session/timeout dari config.
- `triage.service.ts` — `applyFilter()` sebelum LLM; sukses skip → return; error → simpan baris decision `triage` + error, lalu lanjut (fail-open).
- `triage.repository.ts` — `saveFilterResult()` transaksi (insert + set status `filtered` bila skip); `requeueForTriage()` hanya `filtered`/`failed`.
- `dashboard` — feed left join `filter_results`, endpoint requeue `POST /incidents/:id/triage`, audit `triage.requeue`.
- Frontend — tipe `filter`, chip "difilter: kind", keyakinan filter, tombol "Triase manual", status `filtered` di filter feed, hitungan "difilter" di ringkasan.

Test: `jev.filter.spec.ts` (mapping, threshold, unknown kind, error), triage e2e (skip/pass/fail-open), dashboard e2e (feed filter + requeue + 409), config (default false/true).

Ditinjau manual: fail-open, idempotensi filter per pesan (unique message_id), dan tidak ada network di test.