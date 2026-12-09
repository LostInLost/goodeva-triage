---
title: "Bug AI: repository Drizzle lahir di module, bukan di database/repositories"
type: learning
summary: "Bug AI: repository dashboard/sync/triage dibuat di src/modules dan mengimpor Drizzle langsung, melanggar batas database/repositories tanpa penegak. Diperbaiki dengan pemindahan file + tipe enum turunan skema + aturan ESLint no-restricted-imports; terverifikasi 73 test, typecheck, lint."
tags: ["ai-usage", "ai-bug", "backend", "drizzle", "boundary"]
source: "audit boundary 2026-12-09"
confidence: high
scope: project
created_at: "2026-12-09T06:17:09Z"
updated_at: "2026-12-09T06:17:09Z"
---

Gejala: aturan AGENTS.md §3 "Drizzle is used only inside database/repositories/" dilanggar tanpa terdeteksi. Tiga repository (dashboard, sync, triage) dibuat AI di src/modules/*/ dan mengimpor drizzle-orm + database/schema langsung; tidak ada alat yang menegakkan aturan itu.

Akar masalah: saat fase dashboard/sync/triase dibangun, repository dibuat di dekat service-nya (convenience) lalu tidak pernah direview terhadap layout yang sudah didokumentasikan. Selain pelanggaran lokasi, file itu mengimpor tipe kontrak milik module (TriageCategory, TriageOutput, FilterKind, SyncChannel), sehingga pemindahan ke lapisan database akan membalik arah dependensi.

Perbaikan manual: pindahkan ketiga file ke src/database/repositories/ (nama kelas + wiring DI tetap), turunkan tipe nilai kolom dari skema via $inferSelect di database/schema.ts, deklarasikan bentuk input repository secara lokal (FeedQuery, SaveTriageInput.output, markSent response), lalu tambahkan no-restricted-imports di backend/eslint.config.mjs agar batas tidak bisa melenceng lagi (test/helpers/** dikecualikan).

Verifikasi: tsc 0, lint 0 dengan uji negatif eslint --stdin pada src/modules/probe.ts (3 error: drizzle-orm, drizzle-orm/node-postgres, database/schema), docker compose test profile → 73 test lulus (0 fail, container exit 0), typecheck + lint container 0.