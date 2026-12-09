---
title: "Fase 5 selesai — filter Jev opt-in + triase manual"
type: task
summary: "Fase 5 selesai: Jev sebagai filter opt-in sebelum LLM, fail-open saat mati/error, status filtered + tabel filter_results, requeue manual dengan audit; 51 test backend dan verifikasi live lulus."
tags: ["goodeva", "fase-5", "jev", "filter", "status", "done"]
source: "verifikasi test + live compose"
confidence: high
scope: project
created_at: "2026-12-08T08:15:35Z"
updated_at: "2026-12-08T08:15:35Z"
---

Fase 5 selesai (commit `feat(triage): add opt-in Jev pre-filter with fail-open fallback`).

Yang berjalan:
- Filter Jev opt-in (`JEV_ENABLED=false` default) di worker sebelum LLM; pertanyaan `needs_triage` (noul) + `message_kind` (choice). Hasil disimpan di `filter_results` (decision, kind, confidence, model, raw, latency, error).
- `skip` → status `filtered`, LLM tidak dipanggil. `triage` → lanjut LLM seperti biasa.
- Fail-open: JEV_ENABLED=false, key kosong, timeout/402/error → pesan langsung ke LLM; error dicatat di `filter_results.error`.
- Dashboard: feed menampilkan info filter + keyakinan, tombol "Triase manual" untuk pesan `filtered`, endpoint `POST /api/dashboard/incidents/:id/triage` (hanya filtered/failed; 409 selain itu) + audit `triage.requeue`. Metrics menampilkan hitungan "difilter".
- Migrasi `0002_jev_filter.sql`: enum `filtered`, `filter_decision`, `filter_kind`, tabel `filter_results`.

Bukti:
- Backend `bun test` **51 lulus** (JevFilter 4, triage filter 3, dashboard filter/requeue 2, config 1, total semua skenario lama tetap hijau).
- Frontend typecheck/lint/Vitest 5 lulus; build Docker web sukses.
- Live: stack default (`JEV_ENABLED=false`) → POST pesan langsung triaged (mock LLM), tanpa baris filter. Seed pesan `filtered` (spam, confidence 97%) → API feed memuat info filter; klik "Triase manual" → status `received` → worker men-triase (general_inquiry/low) + audit `triage.requeue`.

Berikutnya: incident endpoint (`POST /api/incidents/order-status`), seed demo, cross-service test, REVIEW_NOTES (butuh cuplikan Laravel), lalu reset `down -v` + up untuk DoD.