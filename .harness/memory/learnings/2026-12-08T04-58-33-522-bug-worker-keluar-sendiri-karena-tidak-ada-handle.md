---
title: "Bug: worker keluar sendiri karena tidak ada handle"
type: learning
summary: "Worker exit 0 berulang karena application context tanpa handle event loop; fix ping DB saat start + heartbeat interval + restart policy, terverifikasi worker Up stabil."
tags: ["ai-usage", "ai-bug", "backend", "worker", "goodeva"]
source: "Fase 0 debugging"
confidence: high
scope: project
created_at: "2026-12-08T04:58:33Z"
updated_at: "2026-12-08T04:58:33Z"
---

Gejala: container worker terus `Restarting (0)` — proses keluar dengan kode 0 sesaat setelah "worker ready".

Akar masalah: `NestFactory.createApplicationContext()` tidak menjaga event loop; pg Pool bersifat lazy sehingga tidak ada socket/handle aktif, dan async bootstrap selesai → Node/Bun keluar normal.

Perbaikan:
- ping DB saat start: `await app.get<DbHandle>(DB).pool.query('select 1')` (fail fast bila env salah)
- heartbeat `setInterval(() => undefined, 60_000)`, di-clear saat SIGTERM/SIGINT
- `restart: unless-stopped` di compose sebagai jaring pengaman.

Verifikasi: `docker compose ps` → worker `Up` stabil; log tetap "worker ready".

Catatan: saat job loop asli dibuat (Fase 2), heartbeat diganti loop polling; jangan biarkan interval placeholder menumpuk.