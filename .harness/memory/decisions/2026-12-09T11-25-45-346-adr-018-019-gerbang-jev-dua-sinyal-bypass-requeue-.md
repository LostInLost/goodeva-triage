---
title: "ADR-018/019 — Gerbang Jev dua sinyal + bypass requeue manual"
type: decision
summary: "ADR-018/019: gerbang Jev skip hanya bila kind bukan complaint/question DAN needsTriage=false (monoton, tak menambah false-negative); respons divalidasi Zod -> fail-open; requeue manual set filter_bypass agar triase tidak terjebak skip lama."
tags: ["ai-usage", "ai-decision", "backend", "jev"]
source: "sesi 2026-12-09 perbaikan filter Jev"
confidence: high
scope: project
created_at: "2026-12-09T11:25:45Z"
updated_at: "2026-12-09T11:25:45Z"
---

Keputusan (ADR-018, ADR-019) di `docs/decisions.md`.

ADR-018 — gerbang Jev dua sinyal:
- `gateDecision({kind, needsTriage})` = `skip` hanya bila `kind` bukan `complaint`/`question` DAN `needsTriage=false`; selain itu `triage`. Fungsi murni di `backend/src/modules/triage/filter/gate-policy.ts`.
- Sebelumnya gerbang hanya `noul < 0.5`, sehingga keluhan berprobabilitas rendah dibuang dan spam berprobabilitas tinggi tetap ke LLM; `kind` hanya dicatat.
- Sifat monoton: himpunan skip baru ⊂ himpunan skip lama, jadi tidak menambah false-negative; konsekuensinya panggilan LLM sedikit naik.
- Respons Jev divalidasi Zod (kedua jawaban wajib, `noul` 0–1); payload cacat -> throw -> fail-open, bukan skip diam-diam.
- `FilterDecision.confidence` diganti nama jadi `needsTriageProbability`; kolom DB dan field API `confidence` TIDAK berubah, hanya copy UI jadi "peluang perlu triase".
- Alternatif ditolak: kind dominan (skip spam apa pun probabilitas), pertanyaan urgensi di Jev (butuh kalibrasi + tidak menggantikan triase), dua threshold.

ADR-019 — requeue manual bypass filter:
- Bug: requeue pesan `filtered` menjalankan filter lagi, `saveFilterResult` first-decision-wins mengembalikan `skip`, status tidak diubah -> pesan tertahan `processing` dan di-reclaim berulang; LLM tidak pernah dipanggil.
- Fix: kolom `incoming_messages.filter_bypass` (migration `0004_filter_bypass`), di-set saat requeue; worker melewati filter bila true. Query requeue dibatasi status `filtered`/`failed`.
- Alternatif ditolak: hapus baris filter_results (filter jalan lagi), inferensi processing+skip, ubah decision tersimpan (merusak audit).

Tanpa env baru, tanpa dependency baru. `TriageService.requeue` + `TriageRepository.requeueForTriage` yang tidak terpakai dihapus agar tidak ada dua jalur requeue.