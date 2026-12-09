---
title: "Bug: test e2e tidak pernah jalan (dockerignore + pola nama)"
type: learning
summary: "E2E test tidak terdeteksi karena `.dockerignore` membuang folder test/ dan nama `*-spec.ts` tidak cocok pola Bun; fix keduanya + `docker compose run --build`, hasil 3 test lulus."
tags: ["ai-usage", "ai-bug", "tests", "bun", "docker", "goodeva"]
source: "Fase 0 debugging"
confidence: high
scope: project
created_at: "2026-12-08T04:58:33Z"
updated_at: "2026-12-08T04:58:33Z"
---

Gejala: `bun test` di container api-test hanya menjalankan 2 test (config schema); e2e health tidak pernah muncul meski file ada di repo.

Dua akar masalah yang harus diperbaiki bersamaan:
1. `backend/.dockerignore` mengecualikan `test/`, jadi image test tidak memuat folder itu.
2. Nama file `health.e2e-spec.ts` tidak cocok pola discovery Bun. Pola yang cocok: `*.spec.ts`, `*.test.ts`, `*_spec.ts`, `*_test.ts`. Nama dengan pemisah `-` sebelum `spec` (mis. `e2e-spec.ts`) dilewati.

Perbaikan: hapus `test` dari .dockerignore; rename ke `health.e2e.spec.ts`. Verifikasi: `bun test` → 3 pass (1 e2e + 2 unit).

Tambahan: `docker compose run` tidak otomatis rebuild image; pakai `--build` setelah mengubah file yang di-COPY.