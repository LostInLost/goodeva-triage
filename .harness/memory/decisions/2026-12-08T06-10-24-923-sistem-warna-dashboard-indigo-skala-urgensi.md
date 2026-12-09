---
title: "Sistem warna dashboard: indigo + skala urgensi"
type: decision
summary: "Sistem warna dashboard: indigo untuk aksi, lampu lalu lintas untuk urgensi, hue per kategori, token OKLCH light/dark; satu surface ringkasan dengan bar distribusi, border penuh bertint, kontras 15 pasangan PASS."
tags: ["ai-usage", "ai-decision", "frontend", "design-system", "goodeva"]
source: "redesign dashboard sesi ini"
confidence: high
scope: project
created_at: "2026-12-08T06:10:24Z"
updated_at: "2026-12-08T06:10:24Z"
---

Arah desain dashboard (pilihan user: "Indigo + lampu lalu lintas"):

- Peran warna: indigo `oklch(0.52 0.19 275)` untuk aksi/selection/fokus; skala urgensi = lampu lalu lintas (low hijau, medium amber, high oranye, critical merah); kategori punya hue sendiri (bug rose, billing indigo, feature teal, general slate) dengan soft background + ink gelap; sentimen memakai warna kategori urgensi terkait; status sync memakai hijau/amber/indigo/merah.
- Kanvas netral bernuansa indigo (`oklch(0.985 0.004 280)`), kartu putih, border indigo-abu.
- Aturan: warna hanya untuk aksi/status/wayfinding, bukan dekorasi; tidak ada bar satu sisi pada kartu (aturan craft-floor) — urgensi ditandai border penuh + chip berdot.
- Ringkasan memakai satu surface dengan hairline divider, bukan empat kartu statistik; ditambah bar distribusi urgensi di dalam surface yang sama.
- Semua pasangan teks/kontrol diverifikasi kontras: 15 pasangan PASS ≥4.5:1 (skrip OKLCH→sRGB di `.cache/contrast.mjs`).

Konsekuensi: komponen baru harus memakai token semantik (`bg-urg-*-soft`, `text-*-ink`, `bg-cat-*`), bukan warna Tailwind mentah; mode gelap sudah didefinisikan terpisah (bukan inversi mekanis).