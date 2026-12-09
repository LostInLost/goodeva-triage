---
title: "REVIEW_NOTES.md (Bagian C Laravel) sudah ditulis: matriks 10 temuan (4 blocker: panggilan AI sinkron di request path, tanpa Idempotency-Key, dua pengirim WhatsApp, tanpa validasi status/otorisasi), tiga jawaban review, checklist pre-release, dan asumsi eksplisit karena tidak ada kode Laravel untuk dijalankan."
type: learning
summary: "REVIEW_NOTES.md (Bagian C Laravel) sudah ditulis: matriks 10 temuan (4 blocker: panggilan AI sinkron di request path, tanpa Idempotency-Key, dua pengirim WhatsApp, tanpa validasi status/otorisasi), tiga jawaban review, checklist pre-release, dan asumsi eksplisit karena tidak ada kode Laravel untuk dijalankan."
tags: ["ai-usage", "ai-generated", "review-notes"]
source: "REVIEW_NOTES.md"
confidence: high
scope: project
created_at: "2026-12-09T12:08:20Z"
updated_at: "2026-12-09T12:08:20Z"
---

`REVIEW_NOTES.md` diisi dengan review cuplikan `OrderStatusController::updateStatus` (PR integrasi AI Triage).

Isi: matriks temuan B1–B4 (blocker) + P1–P6, jawaban tiga pertanyaan Bagian C, checklist pre-release A–H, dan ilustrasi bentuk minimal (queue + afterCommit + Idempotency-Key).

Keputusan review: **Request changes**. Rekomendasi integrasi: Opsi A — Laravel tetap satu-satunya pengirim pesan transaksional; event order ke layanan AI hanya membuat tiket, tanpa balasan ke pelanggan.

Konteks penting: repo tidak berisi kode Laravel; semua klaim perilaku (Guzzle tanpa timeout, batas FPM, policy) ditandai sebagai asumsi dan tidak dijalankan. Endpoint `POST /api/incidents/order-status` masih desain (ADR-005, tabel `incident_events` ada) — belum ada modul/controller; README sudah menyebut kondisi ini.

Temuan sebelumnya dari sesi analisis (dipakai ulang): guard `delayed && old !== delayed` tidak menahan `delayed → processing → delayed` maupun dua request bersamaan; template `"Halo{$name}"` kehilangan spasi; `'data' => $order` membocorkan kolom.