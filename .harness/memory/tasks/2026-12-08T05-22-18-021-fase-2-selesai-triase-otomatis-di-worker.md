---
title: "Fase 2 selesai — triase otomatis di worker"
type: task
summary: "Fase 2 selesai: worker men-triase pesan via SKIP LOCKED, mock LLM + fallback deterministik, 25 test lulus, dan pesan live berubah triaged (bug/critical) dalam hitungan detik."
tags: ["goodeva", "fase-2", "triage", "status", "done"]
source: "verifikasi test + live compose"
confidence: high
scope: project
created_at: "2026-12-08T05:22:18Z"
updated_at: "2026-12-08T05:22:18Z"
---

Fase 2 selesai (commit `feat(api): triage pending messages in the worker` + `fix(infra): start worker after api applies migrations`).

Pipeline:
- Worker klaim baris `received` via transaksi `FOR UPDATE SKIP LOCKED`, set `processing`, panggil `LlmProvider` (default `MockLlmProvider`), parse output Zod (strip code fence), satu kali repair, lalu simpan `triage_results` dan set `triaged`.
- Provider error / dua respons invalid → `classifyMessage()` deterministik, `source = fallback`.
- Enum `message_status` ditambah `processing` (migrasi `0001_triage_processing.sql`).
- `TRIAGE_POLL_MS` (default 1000) mengatur interval polling; worker start/stop di `main.worker.ts`.
- Compose: worker `depends_on api healthy` supaya migrasi sudah diterapkan sebelum worker klaim baris.

Bukti:
- `bun test` 25 lulus (triage e2e 5, parser 5, fallback 5, ingestion 7, health/config 3).
- typecheck + lint lulus.
- Live: POST `MSG-TRIAGE-002` → 202; ~4 detik kemudian `status=triaged`, `category=bug`, `urgency=critical`, `source=llm`, `model=mock-triage-v1`.

Berikutnya Fase 3: enqueue sync Notion/WhatsApp untuk urgency high/critical, retry/backoff/dead letter, dan endpoint dashboard.