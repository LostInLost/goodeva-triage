---
title: "Modul sinkronisasi (AI-generated) dan keputusan desainnya"
type: learning
summary: "Modul sync AI-generated: adapter mock Notion/WhatsApp, backoff+jitter, claim SKIP LOCKED untuk pending/failed due, dead letter, lease reclaim, enqueue atomik dari triase; 7 test sync + 2 test enqueue."
tags: ["ai-usage", "ai-generated", "backend", "sync", "goodeva"]
source: "implementasi Fase 3"
confidence: high
scope: project
created_at: "2026-12-08T05:33:07Z"
updated_at: "2026-12-08T05:33:07Z"
---

Modul sync Fase 3 yang dihasilkan AI:

- `integrations/sync-adapter.ts` — interface `SyncAdapter` + tipe channel + token `SYNC_ADAPTERS`.
- `integrations/mock-notion.adapter.ts` / `mock-whatsapp.adapter.ts` — sukses deterministik, `externalId = notion-page-<message_id>` / `wa-message-<message_id>`.
- `sync/sync.policy.ts` — `backoffDelay(attempt, random)` eksponensial + jitter, cap `maxDelayMs`; `isDeadLetter`; token `SYNC_POLICY`.
- `sync/sync.repository.ts` — `claimDue` transaksi (`FOR UPDATE SKIP LOCKED`) memilih `pending` ATAU `failed` dengan `next_retry_at <= now`, menaikkan attempts dan set `sending`/`leased_at`; `markSent`; `markRetry` (status failed + nextRetryAt); `markDead`; `reclaimStale` (sending dengan lease < now − 2×lease → pending).
- `sync/sync.service.ts` — orkestrasi claim → load context (join messages+triage) → adapter → sukses/gagal; dead bila attempts >= max.
- `sync/sync.worker.ts` — polling, reclaim saat start dan periodik; start/stop di `main.worker.ts`.
- `sync/sync.module.ts` — adapter array factory + policy dari ConfigService (`SYNC_MAX_ATTEMPTS`, `SYNC_LEASE_MS`).

Test: `sync.policy.spec.ts` (3), `sync.e2e.spec.ts` (4: sukses, 429→sukses, 500→dead, lease reclaim) memakai FakeClock + adapter skrip + override token; triage e2e ditambah 2 test enqueue high vs low.

Ditinjau manual: transaksi enqueue, urutan state, tidak ada sleep di test (clock digeser).