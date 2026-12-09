---
title: "Bug: crash saat bayar salah dikategorikan billing"
type: learning
summary: "Classifier keyword memilih billing untuk \"force close saat bayar\" karena urutan regex; fix dengan BUG_HARD dicek lebih dulu, diverifikasi unit test + live jadi bug/critical."
tags: ["ai-usage", "ai-bug", "backend", "triage", "goodeva"]
source: "verifikasi live Fase 2"
confidence: high
scope: project
created_at: "2026-12-08T05:22:18Z"
updated_at: "2026-12-08T05:22:18Z"
---

Gejala: pesan "Aplikasi force close saat klik bayar" ditriase sebagai `billing`, padahal crash saat pembayaran adalah bug. Ditemukan saat verifikasi live (`MSG-TRIAGE-001` → billing/critical).

Akar masalah: `classifyMessage()` mengecek regex BILLING (mengandung "bayar") sebelum BUG (mengandung "force close"), sehingga kata konteks pembayaran menang atas sinyal crash.

Perbaikan: tambah `BUG_HARD = /(force close|crash|error|blank|rusak)/` dan cek paling awal sebelum BILLING. Regex BUG lunak (gagal/tidak bisa) tetap setelah billing agar "pembayaran gagal" tetap billing.

Verifikasi: unit test baru "prefers bug when a crash happens during payment"; live `MSG-TRIAGE-002` → `bug/critical`, `source=llm`. Total 25 test lulus.

Pelajaran: urutan rule pada classifier keyword adalah keputusan produk; uji kombinasi kata lintas kategori, bukan hanya satu kategori per test.