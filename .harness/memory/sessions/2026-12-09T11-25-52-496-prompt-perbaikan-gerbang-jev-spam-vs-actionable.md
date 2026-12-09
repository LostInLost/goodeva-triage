---
title: "Prompt: perbaikan gerbang Jev (spam vs actionable)"
type: session
summary: "Prompt: jadikan Jev penyaring jenis pesan (spam vs perlu ditangani) sebelum LLM, plus antisipasi saat Jev tidak aktif; target modul filter triase, schema filter_bypass, test e2e, dan dokumentasi."
tags: ["ai-usage", "ai-prompt", "backend", "jev"]
source: "percakapan 2026-12-09"
confidence: high
scope: project
created_at: "2026-12-09T11:25:52Z"
updated_at: "2026-12-09T11:25:52Z"
---

Prompt pengguna (kutipan): "gak, kan pengenku jev itu untuk classify mana chat yang urgensi, mana yang spam, baru nanti kalau sesuai kondisi bisa dilanjutkan ke LLM atau tidak sama sekali." lalu "mungkin bisa buat rencana plan untuk melakukan perbaikan jev. tapi tetap antisipasi kalau jev tidak diaktifkan."

Target file utama: `backend/src/modules/triage/filter/*` (gate-policy, jev.filter, filter.factory, filter-provider), `backend/src/modules/triage/triage.service.ts`, `backend/src/modules/triage/triage.module.ts`, `backend/src/database/repositories/{triage,dashboard}.repository.ts`, `backend/src/database/schema.ts` + migration `0004_filter_bypass`, `backend/test/triage.e2e.spec.ts`, `backend/test/fixtures/filter-corpus.ts`, `frontend/src/features/dashboard/incident-card.tsx` + test, `docs/{architecture,decisions}.md`, `AGENTS.md`, `README.md`, `AI_USAGE.md`.

Hasil: plan disetujui lewat exit_plan_mode, lalu diimplementasikan penuh. Jawaban analisis sebelumnya (yang tidak diubah kode) menegaskan: Jev tidak pernah diminta menilai urgensi; kontraknya hanya needs_triage + message_kind, dan urgensi tetap milik LLM/fallback deterministik.