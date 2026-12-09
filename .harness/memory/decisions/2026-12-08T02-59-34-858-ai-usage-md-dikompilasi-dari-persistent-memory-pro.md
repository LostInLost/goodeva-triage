---
title: "AI_USAGE.md dikompilasi dari persistent memory project scope"
type: decision
summary: "AI_USAGE.md adalah ringkasan terkurasi dari entri persistent memory bertag `ai-usage` (sub-tag ai-prompt, ai-bug, ai-decision, ai-generated); entri ditulis saat kejadian, bukan direkonstruksi di akhir; `.harness/` tidak di-commit, hanya AI_USAGE.md yang masuk repo."
tags: ["ai-usage", "documentation", "goodeva", "decision", "memory-workflow"]
source: "instruksi user (AI_USAGE = summary dari persistent memory)"
confidence: high
scope: project
created_at: "2026-12-08T02:59:34Z"
updated_at: "2026-12-08T02:59:34Z"
---

Keputusan (instruksi user): AI_USAGE.md tidak ditulis dari ingatan, melainkan hasil kompilasi entri persistent memory.

Taksonomi tag wajib pada setiap memory_write yang relevan:
- ai-usage    : umbrella, wajib ada agar bisa di-query saat kompilasi
- ai-prompt   : prompt yang menghasilkan blok kode non-trivial (kutipan prompt, file target, verdict)
- ai-bug      : bug/kekurangan pada kode hasil AI yang ditemukan dan diperbaiki manual (section paling bernilai)
- ai-decision : keputusan arsitektur di mana saran AI diubah/ditolak, beserta alasannya
- ai-generated: modul/file yang substansinya dihasilkan AI
- tag domain  : backend | frontend | tests | infra | review-notes

Aturan penulisan:
- Tulis entry saat kejadian, bukan di akhir sesi.
- Satu fakta per entry; summary memuat faktanya, bukan label.
- Jangan catat edit trivial, typo, atau output perintah rutin.
- Tanpa secret/API key/PII di memory.
- Scope project (bukan global) agar terikat repo ini.

Mapping ke AI_USAGE.md:
1. Tools used           <- semua entry ai-usage (source + tanggal)
2. Example prompts      <- ai-prompt, pilih 5-7 paling representatif
3. AI-generated parts   <- ai-generated + field file pada ai-prompt
4. Bugs found & fixed   <- ai-bug
5. Deviations/decisions <- ai-decision
6. Verification         <- test yang lulus + batasan yang diketahui

Kompilasi akhir: memory_search tag ai-usage -> kelompokkan -> kurasi -> tulis AI_USAGE.md. Raw memory tetap jadi provenance, bukan isi yang ditempel mentah. .harness/ masuk .gitignore.