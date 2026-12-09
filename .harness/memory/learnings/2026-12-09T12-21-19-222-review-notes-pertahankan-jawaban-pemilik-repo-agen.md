---
title: "REVIEW_NOTES: pertahankan jawaban pemilik repo, agen hanya detail"
type: decision
summary: "REVIEW_NOTES.md ditulis dengan jawaban pemilik repo sebagai pokok (kegagalan menyamar 500, double reply WhatsApp, atomic transaction + job queue + Sentry) dan agen hanya menambah detail teknis — menggantikan instruksi sebelumnya \"jangan menulis jawaban review\"."
tags: ["review-notes", "konvensi", "goodeva"]
source: "dsh"
confidence: high
scope: project
created_at: "2026-12-09T12:21:19Z"
updated_at: "2026-12-09T12:21:19Z"
---

Pemilik repo mengubah instruksi: `REVIEW_NOTES.md` tetap ditulis, tetapi **jawabannya milik pemilik repo**, agen hanya menambah detail. Ini menggantikan entri "jangan menulis jawaban review Laravel".

Tiga jawaban yang harus dipertahankan:
1. Risiko production = kegagalan menyamar: `save()` commit, lalu `notifyIncident()` melempar exception → error 500 padahal data terupdate.
2. Regresi = double notification/balasan untuk satu chat ("Terima kasih sudah melaporkan" + "Kami akan cek lebih lanjut").
3. Perbaikan = transaksi atomik, AI Triage sebagai job queue dengan retry berkelanjutan, logging eksternal (Sentry) saat error.

Detail yang agen tambahkan (tanpa mengubah posisi): outbox (HTTP tidak boleh di dalam transaksi, WhatsApp via `afterCommit`), retry dibatasi + backoff + dead-letter + `Idempotency-Key` deterministik, konteks Sentry + masking PII + fingerprint anti-noise, tabel 4 mekanisme double-reply, dan tabel temuan snippet (validasi status, otorisasi, guard transisi, template spacing, model mentah).

Status: `REVIEW_NOTES.md` (≈300 baris) ditulis dan dikomit di branch `docs/laravel-review-notes`.