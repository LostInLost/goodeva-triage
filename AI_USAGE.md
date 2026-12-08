# AI Usage

Dokumen ini merangkum penggunaan AI Coding Assistant selama pengerjaan. Isinya
dikompilasi dari catatan persistent memory proyek (entri bertag `ai-usage`) pada akhir
setiap milestone, bukan ditulis ulang dari ingatan.

## 1. Assistant yang digunakan

- **DeepSeek Harness (agent)** — analisis instruksi, penyusunan `AGENTS.md`, scaffold
  arsitektur, dan dokumentasi. Model: `deepseek-v4.1-flash`.
- Keputusan stack dan ruang lingkup diambil oleh pemilik repo; agen mengusulkan
  alternatif dan mencatat konsekuensinya di `docs/decisions.md`.

## 2. Contoh prompt utama

| Prompt (ringkas) | Hasil |
|---|---|
| "Coba analisis awal instruksi ini" | Pemetaan deliverable, temuan Bagian C, rencana fase |
| "Buat draft struktur AGENTS.md" | Kerangka 10 bagian, lalu versi lengkap |
| "Siapkan plan untuk init arsitektur" | Rencana Fase 0 (stack, skema, compose, verifikasi) |

Bagian ini diperbarui saat milestone berikutnya; tidak ada prompt yang dicantumkan tanpa
catatan di memory.

## 3. Bagian yang dihasilkan AI

- Scaffold backend/frontend Fase 0: konfigurasi, health module, skema Drizzle, Dockerfile,
  compose, dan dokumen.
- Belum ada logika bisnis (ingest/triase/sync) pada fase ini.

## 4. Bug dan kekurangan yang ditemukan & diperbaiki manual

- Diverifikasi manual: versi paket (Nest 11 vs 12, Next 15 vs 16) dan kompatibilitas
  `nestjs-zod`; hasilnya dikunci di `package.json`.
- Diverifikasi manual: konfigurasi decorator Bun (`emitDecoratorMetadata` harus langsung
  di `tsconfig.json`) dan larangan `bun build` untuk Nest.

## 5. Yang tidak dikerjakan AI

- Keputusan akhir stack, ruang lingkup, dan prioritas fase.
- Analisis dan kesimpulan review Laravel (ditulis di `REVIEW_NOTES.md` pada fase 4).

