---
title: "Implementasi guard prompt injection (AI-generated)"
type: learning
summary: "Implementasi pertahanan prompt injection: detector regex sempit (triage.injection.ts), guard menurunkan high/critical ke low sebelum sync, prompt Jev + LLM diperjelas; 129 test backend lulus termasuk 2 e2e injeksi."
tags: ["ai-usage", "ai-generated", "backend", "tests", "security"]
source: "sesi 2026-12-09"
confidence: high
scope: project
created_at: "2026-12-09T11:45:34Z"
updated_at: "2026-12-09T11:45:34Z"
---

Implementasi AI-generated pertahanan prompt injection (ADR-020).

File:
- Baru: `backend/src/modules/triage/triage.injection.ts` (`looksLikePromptInjection`, `applyInjectionGuard`) + `triage.injection.spec.ts`.
- Diubah: `triage.fallback.ts` (short-circuit injeksi -> general_inquiry/neutral/low), `triage.service.ts` (guard sebelum `channels`/`saveResult`, log `prompt injection downgraded`), `llm/openai-compatible.provider.ts` (rubrik urgensi + aturan anti-injeksi di SYSTEM_PROMPT), `filter/jev.filter.ts` (kriteria needs_triage false + spam mencakup instruksi ke asisten), spec fallback/provider/jev, dan `test/triage.e2e.spec.ts` (2 test baru).
- Docs: README bagian Filter Jev, docs/architecture.md (alur + tabel kegagalan), docs/decisions.md ADR-020, AGENTS.md invariant 7, AI_USAGE.md.

Bukti insiden asli (query DB): triage source llm, model hy4-flash, urgency high; sync_attempts notion body menolak permintaan, whatsapp reply tidak memuat HACKED; filter_results decision=triage kind=other confidence=0.76.

Verifikasi: `bun test` host 129 pass (sebelumnya 115), termasuk e2e `downgrades an injection attempt so no ticket or reply is sent` (0 sync) dan `filters an injection attempt the filter classifies as other` (status filtered, LLM 0 panggilan).

Catatan: `applyInjectionGuard` memaksa category general_inquiry + sentiment neutral + urgency low; summary LLM dipertahankan agar operator melihat percobaan injeksi.