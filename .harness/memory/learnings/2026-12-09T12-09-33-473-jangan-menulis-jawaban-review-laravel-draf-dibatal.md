---
title: "Jangan menulis jawaban review Laravel — draf dibatalkan"
type: learning
summary: "REVIEW_NOTES.md dibatalkan atas permintaan pemilik repo: commit 64f9f55 (branch docs/laravel-review-notes) dihapus, repo kembali bersih di d11dbf1; jangan menulis jawaban review Laravel karena pemilik repo punya solusi sendiri."
tags: ["review-notes", "konvensi", "goodeva"]
source: "dsh"
confidence: high
scope: project
created_at: "2026-12-09T12:09:33Z"
updated_at: "2026-12-09T12:09:33Z"
---

Pemilik repo meminta agar agen tidak menulis jawaban review Laravel di `REVIEW_NOTES.md` — ia punya solusinya sendiri.

Tindakan: commit `64f9f55` di branch `docs/laravel-review-notes` dihapus (`git branch -D`), sehingga `REVIEW_NOTES.md` tidak ada dan `README.md`/`AI_USAGE.md` kembali ke keadaan `d11dbf1`. Commit masih bisa dipulihkan dari reflog bila diminta.

Aturan ke depan: jangan mengarang atau mengklaim jawaban untuk artifact yang dinilai orang lain (review notes, AI usage, jawaban wawancara) kecuali diminta eksplisit; cukup bantu bagian teknis (kode, test, verifikasi).