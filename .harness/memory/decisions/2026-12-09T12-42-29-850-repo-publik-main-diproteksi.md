---
title: "Repo publik + main diproteksi"
type: decision
summary: "Repo goodeva-triage dijadikan publik (proteksi tidak tersedia di privat+Free) dan main diproteksi: wajib PR, force-push/penghapusan diblokir, enforce_admins aktif; push langsung ke main ditolak, termasuk oleh owner."
tags: ["goodeva", "git", "github", "security"]
source: "dsh"
confidence: high
scope: project
created_at: "2026-12-09T12:42:29Z"
updated_at: "2026-12-09T12:42:29Z"
---

Repo `LostInLost/goodeva-triage` sekarang **publik** dan `main` **dilindungi**.

Alasan publik: proteksi branch tidak tersedia untuk repo privat di GitHub Free — branch protection maupun ruleset ditolak `403 Upgrade to GitHub Pro or make this repository public`.

Sebelum publik, dipastikan `.env` tidak pernah ter-track di seluruh history (hanya `.env.example`) dan 65 entri memory bersih dari secret/token/nomor nyata.

Setelan proteksi `main`: wajib PR (approval 0, solo), `enforce_admins=true`, force-push dan penghapusan branch diblokir, conversation resolution wajib, linear history tidak diwajibkan (merge commit dipakai), lock branch mati.

Konsekuensi kerja: push langsung ke `main` kini ditolak untuk semua orang termasuk owner; setiap perubahan harus lewat branch + PR lalu merge. Commit memory pun ikut aturan ini.