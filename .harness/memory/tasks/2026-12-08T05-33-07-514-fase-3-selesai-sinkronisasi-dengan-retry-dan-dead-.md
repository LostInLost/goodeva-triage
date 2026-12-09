---
title: "Fase 3 selesai — sinkronisasi dengan retry dan dead letter"
type: task
summary: "Fase 3 selesai: urgency high/critical otomatis enqueue sync Notion+WhatsApp, retry backoff/dead letter/lease berjalan, 34 test lulus, dan live kedua channel sent dengan external_id."
tags: ["goodeva", "fase-3", "sync", "status", "done"]
source: "verifikasi test + live compose"
confidence: high
scope: project
created_at: "2026-12-08T05:33:07Z"
updated_at: "2026-12-08T05:33:07Z"
---

Fase 3 selesai (commit `feat(worker): deliver high-urgency syncs with retries and dead letters`).

Yang berjalan:
- Triase urgency `high`/`critical` menulis 2 baris `sync_attempts` (notion, whatsapp) dalam transaksi yang sama dengan `triage_results` (atomic).
- `SyncWorker` polling: klaim `pending` atau `failed` yang due via `FOR UPDATE SKIP LOCKED`, set `sending` + `leased_at`, attempts+1; adapter mock sukses → `sent` + `external_id`; gagal → `failed` + backoff eksponensial+jitter; mencapai `SYNC_MAX_ATTEMPTS` → `dead`.
- Sweep lease: baris `sending` dengan `leased_at` < now − 2×`SYNC_LEASE_MS` dikembalikan ke `pending` saat start dan periodik.
- Env baru: `SYNC_MAX_ATTEMPTS` (5), `SYNC_POLL_MS` (1000), `SYNC_LEASE_MS` (60000).

Bukti:
- `bun test` **34 lulus** (sync e2e 4 + policy 3, triage 7, ingestion 3, parser 5, fallback 5, health/config 3).
- typecheck + lint lulus.
- Live: POST `MSG-SYNC-001` (urgency high) → 202; beberapa detik kemudian 2 baris sync `status=sent`, `attempts=1`, `external_id=notion-page-MSG-SYNC-001` dan `wa-message-MSG-SYNC-001`.

Berikutnya Fase 4: endpoint dashboard (`GET /api/dashboard/metrics`, `GET /api/incidents` feed, `PATCH` override kategori + audit_log, `POST` retry sync) dan UI Next.js; test skenario 13–14.