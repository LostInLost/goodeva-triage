---
title: "CI tests workflow hanya menjalankan test"
type: decision
summary: "CI `tests` workflow ditambahkan: satu job menjalankan test backend (api-test) dan frontend (web-test) lewat perintah compose kanonik, trigger push/PR ke main; tanpa lint/typecheck sesuai permintaan."
tags: ["ai-usage", "ai-generated", "infra"]
source: "dsh"
confidence: high
scope: project
created_at: "2026-12-09T12:55:34Z"
updated_at: "2026-12-09T12:55:34Z"
---

Menambah CI `.github/workflows/tests.yml` untuk menjalankan test saja (tanpa lint/typecheck/build), sesuai permintaan pemilik repo.

Desain:
- Trigger: `push` ke `main`, `pull_request` ke `main`, `workflow_dispatch`; `permissions: contents: read`; concurrency per ref dengan `cancel-in-progress`.
- Satu job `test`: checkout → `cp .env.example .env` → `docker compose --profile test run --rm --build api-test bun test` → `docker compose --profile test run --rm --build web-test bunx vitest run` → `docker compose down -v` (always).
- Memakai perintah kanonik AGENTS §4 apa adanya, jadi image + Postgres + test DB (`triage_test`) identik dengan lokal; tidak memasang Bun/Postgres manual di runner.

Verifikasi lokal: backend 136 test lulus, frontend 25 test lulus, YAML valid (python yaml, 1 job 5 langkah). AGENTS §1/§4 dan README diperbarui. Required status check pada branch protection belum diaktifkan.