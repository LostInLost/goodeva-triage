---
title: "Bug: select kategori tidak mengikuti hasil triase (fixed)"
type: learning
summary: "Bug UI: kartu insiden mount saat pesan masih `received`, sehingga useState(triage?.category) basi dan select menampilkan \"Umum\" + tombol Simpan; diperbaiki dengan draft state turunan + test regresi komponen (gagal di kode lama, lulus di kode baru) dan verifikasi live select menjadi \"Bug\"."
tags: ["ai-usage", "ai-bug", "frontend"]
source: "laporan pengguna via screenshot + implementasi fix"
confidence: high
scope: project
created_at: "2026-12-09T06:33:15Z"
updated_at: "2026-12-09T06:33:15Z"
---

Gejala: setelah triase selesai, select Kategori di kartu insiden menampilkan "Umum" (general_inquiry) padahal chip triase menunjukkan "Bug"/kategori lain, dan tombol "Simpan kategori" muncul seolah operator mengubah kategori. Terjadi saat pesan dikirim selagi dashboard terbuka.

Akar masalah: `frontend/src/features/dashboard/incident-card.tsx` memakai `useState<TriageCategory>(triage?.category ?? 'general_inquiry')`. Nilai awal useState hanya dievaluasi saat mount. Feed menampilkan pesan `received`, jadi kartu mount dengan `triage = null` → state awal 'general_inquiry'. Saat refetch berikutnya membawa triase `bug`, state lama tidak ikut berubah sehingga `categoryChanged` menjadi true (bug server vs Umum lokal).

Perbaikan: ganti state salinan menjadi draft lokal untuk editan operator:
`const [draftCategory, setDraftCategory] = useState<TriageCategory | null>(null);`
`const category = draftCategory ?? triage?.category ?? 'general_inquiry';`
onChange menulis draft; setelah simpan sukses draft == kategori server sehingga "Kategori sesuai." Otomatis mengikuti triase saat data datang.

Test regresi: `frontend/src/features/dashboard/incident-card.test.tsx` merender kartu untriaged lalu `rerender` triaged → select harus 'bug', tanpa tombol Simpan; plus test pilihan operator tetap tersimpan. Diverifikasi test ini GAGAL pada komponen lama dan LULUS pada versi fix.

Infrastruktur test: `frontend/vitest.config.mts` diberi alias `@` → `src` (komponen memakai impor `@/...`), dan `frontend/vitest.setup.ts` menambahkan `afterEach(cleanup)` karena Vitest tanpa globals tidak mengaktifkan auto-cleanup Testing Library (sebelumnya dua root DOM bertahan dan query mengarah ke kartu lama).

Verifikasi: 18 test Vitest lulus, typecheck + lint frontend hijau, 73 test backend tetap hijau. Live di browser: kirim pesan baru, reload saat masih `received` (kartu tanpa select), 14 detik kemudian select bernilai 'bug' / label "Bug", tidak ada tombol Simpan, tampil "Kategori sesuai.". Catatan: `getByLabelText` bisa menipu saat ada dua kartu ber-id sama karena `htmlFor`/id duplikat — itu gejala cleanup test, bukan bug produk.