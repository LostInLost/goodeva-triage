---
title: "Repository Drizzle dipindah ke database/repositories (AI-generated)"
type: learning
summary: "Tiga repository Drizzle (dashboard/sync/triage) dipindah ke src/database/repositories; tipe enum kolom diturunkan dari schema via $inferSelect sehingga database tidak mengimpor module; ESLint no-restricted-imports menegakkan batas. Verifikasi: 73 test (unit+e2e), typecheck, lint lulus."
tags: ["ai-usage", "ai-generated", "backend", "drizzle", "boundary"]
source: "implementasi refactor/drizzle-boundary 2026-12-09"
confidence: high
scope: project
created_at: "2026-12-09T06:16:57Z"
updated_at: "2026-12-09T06:16:57Z"
---

Perubahan (ADR-015): tiga repository dipindah dari src/modules/*/ ke src/database/repositories/ (dashboard, sync, triage). Nama kelas dan pendaftaran provider per module tidak berubah (pola sama seperti HealthRepository/IncomingMessagesRepository).

Supaya lapisan database tidak mengimpor module (arah dependensi terbalik), tipe nilai kolom diturunkan dari skema di src/database/schema.ts:
  export type MessageStatus = (typeof incomingMessages.$inferSelect)['status'];
  (idem TriageCategory, TriageSentiment, TriageUrgency, FilterKind, SyncChannel, SyncStatus)
Repository mendeklarasikan bentuk input sendiri (FeedQuery di dashboard.repository, SaveTriageInput.output di triage.repository, markSent response: Record<string, unknown>), sementara module tetap memakai tipe kontrak Zod. Kecocokan bentuk dijamin tsc di call site.

Pagar: backend/eslint.config.mjs → no-restricted-imports untuk drizzle-orm, drizzle-orm/*, dan **/database/schema pada files src/**/*.ts dengan ignores src/database/**. test/helpers/** sengaja di luar cakupan karena membangun fixture sendiri. Dibuktikan dengan eslint --stdin --stdin-filename src/modules/probe.ts (3 error muncul), dan lint penuh tetap 0.

Verifikasi: host → tsc 0, bun run lint 0, 44 unit test lulus. Docker (compose test profile) → bun test 73 pass/0 fail (exit 0), typecheck 0, lint 0.

Catatan lingkungan (penting): `bun run typecheck` di host memakai tsc 6.0.3 milik checkout harness di PATH sehingga gagal TS5107 sebelum perubahan apa pun; jalankan `node ./node_modules/typescript/bin/tsc --noEmit` (tsc proyek 5.9.3) atau versi kanonik di Docker. `docker compose ... | Out-String` di PowerShell kadang melaporkan exit 1 walau container exit 0 — cek dengan sh -c 'cmd; echo EXIT=$?'.

Follow-up yang belum dikerjakan: menyatukan daftar nilai enum Zod (triage.schema.ts, dashboard.schema.ts) dengan pgEnum di schema.