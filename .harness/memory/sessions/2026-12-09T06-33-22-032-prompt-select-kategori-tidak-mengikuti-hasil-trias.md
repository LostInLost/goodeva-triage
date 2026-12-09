---
title: "Prompt: select kategori tidak mengikuti hasil triase"
type: session
summary: "Prompt: setelah AI triase, select kategori selalu \"Umum\" dan tampak seperti mengubah kategori; target incident-card.tsx + test komponen + setup Vitest."
tags: ["ai-usage", "ai-prompt", "frontend"]
source: "sesi fix bug UI"
confidence: high
scope: project
created_at: "2026-12-09T06:33:22Z"
updated_at: "2026-12-09T06:33:22Z"
---

Prompt user (kutipan): "ketika aku bikin pesan ya, itu setelah AI selesai triase, ntah kenapa select kategorinya selalu tidak memilih sesuai dengan kategori yang diberikan setelah triase. lihat gambar, jadinya state nya seperti mengubah kategori, padahal tidak. itu harusnya bug tapi ketika selesai triase, select malah pilih umum bukan bug."

Target file:
- frontend/src/features/dashboard/incident-card.tsx (fix state kategori → draft turunan)
- frontend/src/features/dashboard/incident-card.test.tsx (baru, test regresi)
- frontend/vitest.config.mts (alias `@` → src)
- frontend/vitest.setup.ts (cleanup Testing Library)
- AI_USAGE.md (baris bug + prompt)

Hasil: playbook audit cepat — reproduksi live (kartu mount untriaged → setelah triase select Bug), fix, test regresi terbukti gagal pada kode lama, lalu commit `fix(web): keep category select in sync with triage result`.