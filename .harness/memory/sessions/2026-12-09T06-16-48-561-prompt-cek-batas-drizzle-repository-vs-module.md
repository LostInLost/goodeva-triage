---
title: "Prompt: cek batas Drizzle (repository vs module)"
type: session
summary: "Prompt: cek batas Drizzle — impor Drizzle harus di repository, bukan di module; audit menemukan dashboard/sync/triage repository masih di src/modules dan mengimpor drizzle-orm langsung."
tags: ["ai-usage", "ai-prompt", "backend", "drizzle", "boundary"]
source: "user prompt 2026-12-09"
confidence: high
scope: project
created_at: "2026-12-09T06:16:48Z"
updated_at: "2026-12-09T06:16:48Z"
---

Kutipan prompt (2026-12-09): "tolong cek drizzle boundary, harusnya di impor ke repository bukan di module".

Target file yang diminta diperiksa: backend/src/modules/*/*.repository.ts dan backend/src/database/repositories/.

Hasil audit: 3 dari 5 repository melanggar aturan AGENTS.md §3 ("Drizzle is used only inside database/repositories/"):
- src/modules/dashboard/dashboard.repository.ts (drizzle-orm + database/schema + tipe TriageCategory dari module triage)
- src/modules/sync/sync.repository.ts (drizzle-orm + database/schema + SyncChannel/SyncResponse dari integrations)
- src/modules/triage/triage.repository.ts (drizzle-orm + database/schema + TriageOutput/FilterKind/SyncChannel dari module)

Yang sudah patuh: database/repositories/health.repository.ts dan incoming-messages.repository.ts.

Keputusan yang disetujui pengguna sebelum eksekusi: branch dari feat/sync-mock-artifacts (bukan main) + push + PR ke main; verifikasi DB lewat docker compose test profile.