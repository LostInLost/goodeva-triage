---
title: "Bug: varian Button kurang saat dashboard memakai secondary"
type: learning
summary: "Tombol secondary gagal typecheck karena button.tsx manual hanya punya default/outline/ghost; ditambah varian secondary+destructive, lalu typecheck/lint/build/UI lulus."
tags: ["ai-usage", "ai-bug", "frontend", "shadcn", "goodeva"]
source: "implementasi dashboard"
confidence: high
scope: project
created_at: "2026-12-08T05:55:10Z"
updated_at: "2026-12-08T05:55:10Z"
---

Gejala: `frontend` typecheck gagal `Type '"secondary"' is not assignable to type '"default" | "outline" | "ghost" | null | undefined'` saat memakai `<Button variant="secondary">` di incident card.

Akar masalah: `button.tsx` ditulis manual lebih awal (bukan hasil CLI) dan hanya punya varian default/outline/ghost; kode dashboard mengasumsikan varian shadcn standar.

Perbaikan: tambah varian `secondary` dan `destructive` dengan token tema (`bg-secondary`, `text-destructive`) agar setara shadcn.

Verifikasi: `bun run typecheck`, `bun run lint`, `next build` lulus; UI merender tombol Simpan/Retry.

Pelajaran: komponen ui yang ditulis manual harus menyamai permukaan varian shadcn sebelum dipakai lintas fitur; jika memakai CLI, tetap baca hasilnya (dua bug beruntun: import `cn` dan varian kurang).