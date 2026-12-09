---
title: "State sinkron dengan durasi + dialog payload lengkap (AI-generated)"
type: learning
summary: "State sinkron per kanal: feed mengembalikan enqueued_at/sent_at/elapsed_seconds/retry_in_seconds (dihitung sync-timing.ts), kartu menampilkan durasi + hitungan retry, dan tombol Detail membuka dialog Radix (dari paket radix-ui) berisi payload lengkap Notion/WhatsApp + JSON mentah; log worker menambah duration_ms."
tags: ["ai-usage", "ai-generated", "backend", "frontend"]
source: "permintaan fitur setelah audit sync"
confidence: high
scope: project
created_at: "2026-12-09T08:55:31Z"
updated_at: "2026-12-09T08:55:31Z"
---

Fitur: state sinkron Notion/WhatsApp dengan durasi + dialog payload lengkap.

Backend:
- `sync-timing.ts` (baru, modules/dashboard) menghitung dari `SyncRow` (repository menambah select `createdAt`, `updatedAt`, `nextRetryAt`):
  - `enqueuedAt` = created_at ISO
  - `sentAt` = updated_at bila status `sent`, selain itu null
  - `elapsedSeconds` = round((sent? updated_at : now) − created_at) — durasi antre→terkirim, atau sudah menunggu berapa detik
  - `retryInSeconds` = ceil(next_retry_at − now) khusus `failed`, di-clamp >= 0
- jenis `SyncRow` diimpor dari repository agar modul tidak melanggar Larangan impor `database/schema` (ESLint no-restricted-imports).
- dashboard feed mengembalikan `enqueued_at`, `sent_at`, `elapsed_seconds`, `retry_in_seconds`.
- `sync.service` log `duration_ms` (Date.now selisih sekitar adapter.send) — bukan dipersist karena tidak ada kolom.
- Test: `sync-timing.spec.ts` (4 kasus: sent, pending, failed, jadwal lewat), dashboard e2e +3 assertion (timing terkirim, pending sent_at null, failed retry_in_seconds).

Frontend:
- `sync-delivery.ts` + `describeSyncTiming`: "Selesai dalam N dtk", "kurang dari 1 dtk", "Gagal, coba lagi dalam N dtk", "Menunggu N dtk", "Sedang mengirim…", "Gagal permanen, menunggu retry manual".
- `components/ui/dialog.tsx` dibangun dari `Dialog` paket `radix-ui` (sudah terpasang, dipakai badge Slot) — tanpa dependency baru; berisi overlay, konten fixed center, title/description/close.
- `sync-detail-dialog.tsx`: metadata (status, durasi, percobaan, antre/terkirim WIB, external id, error), payload lengkap (judul/isi/URL Notion atau tujuan/teks WhatsApp), dan `<details>` JSON mentah.
- kartu: baris kecil "Selesai dalam … · Detail" dan tombol Detail per kanal membuka dialog (aria-label "Lihat detail Notion/WhatsApp").

Verifikasi: 78 test backend, 24 test frontend (termasuk 2 test dialog via Radix di jsdom), typecheck+lint hijau. Live: pesan `MSG-TIMING-001` → log `sync sent … duration_ms=0/1`; API feed `enqueued_at`/`sent_at`/`elapsed_seconds`/`retry_in_seconds`; dialog Notion menampilkan judul+body+URL+JSON, dialog WhatsApp menampilkan `Ke: +6281*****010` + teks; ESC menutup dialog.

Catatan: durasi 0 dtk itu wajar karena worker poll 1s dan mock instan; angka dibulatkan ke detik dan UI menampilkan "kurang dari 1 dtk".