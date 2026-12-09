---
title: "Fase 1 selesai — ingest webhook idempotent"
type: task
summary: "Fase 1 selesai: webhook ingest idempotent (202/200/422) tersimpan dengan raw payload, 10 test backend lulus, dan compose kini mengambil env dari .env via env_file tanpa kredensial default."
tags: ["goodeva", "fase-1", "ingestion", "status", "done"]
source: "verifikasi curl + bun test sesi ini"
confidence: high
scope: project
created_at: "2026-12-08T05:13:04Z"
updated_at: "2026-12-08T05:13:04Z"
---

Fase 1 selesai (commit `feat(api): ingest incoming messages idempotently`).

Endpoint: `POST /api/webhooks/incoming-message` dengan payload `message_id`, `sender_phone` (E.164), `customer_name`, `message_text` (≤4000), `timestamp` (ISO 8601 UTC).
- Baru → `202`, simpan raw payload + status `received`.
- Duplikat `message_id` → `200`, `duplicate: true`, tanpa baris kedua.
- Invalid (telepon/timestamp/field) → `422` dengan daftar issue, tanpa baris.

Bukti: curl 202/200/422, `select count(*)` = 1 setelah 3 request; `bun test` 10 lulus (health 1, ingestion e2e 3, schema 4, config 2); typecheck + lint backend/frontend lulus.

Perubahan infra menyertai: compose kini mengimpor `.env` via `env_file` (tanpa default kredensial), `.env.example` placeholder `change-me-local`, `.dockerignore` mengecualikan `.env*`; image terverifikasi tidak memuat `.env`.

Berikutnya Fase 2: worker triage (claim pending, LLM mock + fallback deterministik, simpan triage_results).