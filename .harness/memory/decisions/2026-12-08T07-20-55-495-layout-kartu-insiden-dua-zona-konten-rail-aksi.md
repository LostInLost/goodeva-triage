---
title: "Layout kartu insiden: dua zona konten + rail aksi"
type: decision
summary: "Kartu insiden jadi dua zona: konten di kiri, rail aksi/sinkronisasi 256px di kanan; mobile menumpuk dengan divider; status chip hanya non-final, Simpan hanya saat kategori berubah."
tags: ["ai-usage", "ai-decision", "frontend", "design", "goodeva"]
source: "feedback user + implementasi"
confidence: high
scope: project
created_at: "2026-12-08T07:20:55Z"
updated_at: "2026-12-08T07:20:55Z"
---

Keputusan layout kartu insiden (setelah feedback "layout masih kacau"):

- Kartu dibagi dua zona: konten di kiri (nama + chip urgensi, meta id/waktu, teks pesan, chip kategori/sentimen/sumber, ringkasan AI) dan rail aksi tetap 256px di kanan (Kategori + select + Simpan, lalu baris Sinkronisasi per channel).
- Mobile: rail menumpuk di bawah konten dengan divider full-width (`border-t`), bukan border samping.
- Status pesan hanya ditampilkan bila bukan `triaged`, agar header tidak ramai.
- Tombol Simpan hanya muncul saat kategori berubah; jika tidak, teks "Kategori sesuai." (menghindari tombol primary disabled di setiap kartu).
- Retry sync diletakkan sebaris dengan status channel, bukan baris terpisah.
- Copy "Belum ada baris sinkronisasi." menggantikan klaim yang bisa salah untuk urgensi tinggi.

Alasan: kolom kanan menghilangkan ruang kosong besar, mengelompokkan aksi, dan menjaga sinyal urgensi tetap di header kiri. Konsekuensi: semua kartu insiden harus mengikuti grid dua zona ini; jangan menambah aksi lepas di body kartu.