---
title: "Bug: pg Pool tanpa error handler mematikan API"
type: learning
summary: "API crash saat database restart karena pg.Pool tanpa listener 'error' (57P01) mematikan proses; fix pool.on('error') + timeout, lalu stop/start db menghasilkan 503→200 tanpa restart."
tags: ["ai-usage", "ai-bug", "backend", "postgres", "goodeva"]
source: "Fase 0 debugging"
confidence: high
scope: project
created_at: "2026-12-08T04:58:33Z"
updated_at: "2026-12-08T04:58:33Z"
---

Gejala: saat `docker compose stop db`, container API ikut mati (bukan 503). Log menunjukkan objek Pool tercetak lalu proses exit, dengan `code: "57P01"` (admin shutdown) dari pg-protocol.

Akar masalah: `pg.Pool` meng-emit event `error` untuk idle client yang diputus server; tanpa listener, event `error` menjadi uncaught dan mematikan proses (Bun).

Perbaikan di `database/client.ts`:
- `pool.on('error', (e) => console.error(...))`
- `connectionTimeoutMillis: 5000`, `idleTimeoutMillis: 30000`
- health endpoint sudah menangkap error query → 503.

Verifikasi: stop db → `503 {"db":"down"}`; start db → `200 {"db":"up"}` tanpa restart container.

Pelajaran: setiap resource yang punya event emitter (pg Pool) wajib punya error handler, terutama di jalur yang dipakai health check.