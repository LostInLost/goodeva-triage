---
title: "Kebijakan retry, dead letter, dan lease sinkronisasi"
type: decision
summary: "Kebijakan sync: klaim pending/failed due via SKIP LOCKED, attempts naik per klaim, backoff eksponensial+jitter, dead setelah max, lease reclaim 2×SYNC_LEASE_MS, enqueue atomik untuk high/critical."
tags: ["ai-usage", "ai-decision", "backend", "sync", "goodeva"]
source: "desain Fase 3"
confidence: high
scope: project
created_at: "2026-12-08T05:33:07Z"
updated_at: "2026-12-08T05:33:07Z"
---

Keputusan retry sinkronisasi (ADR-010):

- `sync_attempts` adalah antrean; tidak ada Redis.
- Klaim: transaksi `FOR UPDATE SKIP LOCKED` memilih `pending` atau `failed` dengan `next_retry_at <= now`; setiap klaim menaikkan `attempts` dan menyetel `sending` + `leased_at`. `failed` sengaja tetap terlihat di dashboard antara percobaan.
- Gagal sementara: status `failed`, `last_error`, `next_retry_at` = now + backoff eksponensial + jitter (base 1s, cap 60s).
- Batas: `attempts >= SYNC_MAX_ATTEMPTS` → `dead` (terminal, `next_retry_at` diisi now agar kolom notNull).
- Crash: `sending` dengan `leased_at` lebih tua dari `now − 2×SYNC_LEASE_MS` dikembalikan ke `pending` oleh sweep saat start + periodik.
- Enqueue hanya untuk urgency `high`/`critical`, di transaksi yang sama dengan penyimpanan `triage_results` supaya tidak ada pesan berstatus triaged tanpa sync.

Konsekuensi: retry deterministik dan bisa diuji dengan FakeClock tanpa sleep; retry manual dashboard (Fase 4) cukup memindahkan baris `failed`/`dead` ke `pending` dengan attempts di-reset atau dipertahankan sesuai kebutuhan UI.