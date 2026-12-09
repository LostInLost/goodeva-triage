---
title: "Memory AI di-commit untuk transparansi"
type: decision
summary: "Mulai sekarang `.harness/memory/` di-commit (transparansi AI): `.gitignore` jadi `.harness/*` + `!.harness/memory/`, AGENTS §6/§8 dan README/AI_USAGE diperbarui, memory dipindai bersih dari secret; menggantikan aturan lama \"`.harness/` stays untracked\"."
tags: ["memory-workflow", "transparency", "goodeva"]
source: "dsh"
confidence: high
scope: project
created_at: "2026-12-09T12:27:31Z"
updated_at: "2026-12-09T12:27:31Z"
---

Keputusan: `.harness/memory/` di-commit ke repo (63 entri, 111 KB) agar jejak AI bisa diaudit langsung; `.harness/tmp/` tetap lokal.

Perubahan: `.gitignore` memakai `.harness/*` + `!.harness/memory/`; AGENTS.md §6 (daftar yang tidak boleh di-commit) dan §8 (aturan "never commit raw memory") diperbarui; README bagian Struktur dan intro AI_USAGE menyebut lokasinya. Sebelum commit, seluruh memori dipindai untuk secret/token/PII — hasilnya bersih (hanya nomor palsu `+6281234567890` yang sejak awal ada di kode).

Menggantikan entri `2026-12-08T02-59-34-858` (AI_USAGE.md dikompilasi dari memory) yang menyatakan `.harness/` tidak di-commit. Aturan baru: AI_USAGE.md tetap ringkasan terkurasi; memory adalah lampiran audit; entri bertanda waktu, yang terbaru berlaku bila bertentangan.

Konsekuensi: setiap kali memory bertambah, commit ikut bertambah — perlu disiplin agar tidak ikut membawa secret atau jawaban yang belum final.