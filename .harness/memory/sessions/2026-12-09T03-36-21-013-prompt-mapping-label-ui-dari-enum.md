---
title: "Prompt: mapping label UI dari enum"
type: session
summary: "Prompt user: buat mapping terjemahan agar label tidak menampilkan kategori mentah; target labels.ts + chip/dropdown dashboard."
tags: ["ai-usage", "ai-prompt", "frontend", "labels", "goodeva"]
source: "prompt user"
confidence: high
scope: project
created_at: "2026-12-09T03:36:21Z"
updated_at: "2026-12-09T03:36:21Z"
---

Prompt (kutipan): "Buat mapping translations nya, biar gak raw category yang muncul di label."

Target files:
- `frontend/src/lib/labels.ts` (baru)
- `frontend/src/features/dashboard/incident-card.tsx`
- `frontend/src/features/dashboard/dashboard-view.tsx`
- `frontend/src/features/dashboard/metrics-strip.tsx`
- `frontend/src/lib/labels.test.ts` (baru)

Hasil: modul label terpusat (kategori, urgensi, sentimen, status, sync status/channel, jenis filter, sumber), dipakai di chip dan dropdown; nilai enum mentah tetap untuk query/API. 3 test Vitest ditambahkan.