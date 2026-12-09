# Arsitektur

## Konteks

Aplikasi menerima masukan pelanggan dari kanal pesan (disimulasikan sebagai webhook),
mengubahnya menjadi insiden terstruktur, dan menyinkronkannya ke alat operasional.
Aplikasi Laravel perusahaan hanya menjadi **konsumen** kontrak ini; kodenya tidak ada di
repo dan tidak diubah.

```
WhatsApp (mock) ──webhook──► api ──► PostgreSQL ──► worker ──► Notion (mock)
                               ▲                     │
Dashboard (web) ──/api/*───────┘                     └──► WhatsApp (mock)
```

## Komponen

| Komponen | Tanggung jawab | Tidak boleh |
|---|---|---|
| `api` | Validasi request, persist, enqueue (tulis baris `pending`), baca untuk dashboard | Memanggil LLM/Notion/WhatsApp |
| `worker` | Klaim pekerjaan dari Postgres, panggil adapter, catat hasil & retry | Melayani HTTP |
| `db` | Sumber kebenaran: pesan, hasil triase, status sync, audit, idempotency | — |
| `web` | Menampilkan metrik/feed, simulator webhook, memicu override & retry lewat API | Menyimpan state server |

## Model data

| Tabel | Fungsi | Kunci |
|---|---|---|
| `incoming_messages` | Pesan mentah yang diterima; `filter_bypass` menandai triase manual | `message_id` unik |
| `filter_results` | Keputusan filter pra-triase (Jev) per pesan | satu baris per pesan |
| `triage_results` | Hasil triase terstruktur | satu baris per pesan |
| `sync_attempts` | Antrean outbox per channel + artefak respons provider (`response`) | unik (`message_id`,`channel`), indeks klaim (`status`,`next_retry_at`) |
| `incident_events` | Event dari aplikasi Laravel | `idempotency_key` unik |
| `audit_log` | Jejak aksi manual | indeks (`entity_type`,`entity_id`) |

Enum yang dipakai: `triage_category`, `triage_sentiment`, `triage_urgency`,
`message_status`, `triage_source`, `filter_decision`, `filter_kind`, `sync_channel`,
`sync_status`.

Lapisan backend bersifat satu arah: `modules/` → `database/repositories/` →
`database/schema.ts`. Query builder Drizzle hanya muncul di `database/repositories/`
(ditegakkan ESLint); module menyuntikkan repository dan mengirim tipe kontrak Zod,
sedangkan tipe nilai kolom diturunkan dari skema.

## Alur

### Sekarang (Fase 5)

1. `GET /api/health` → cek `select 1` ke database.
2. Database tidak tersedia → `503` dengan `db: down`.
3. `POST /api/webhooks/incoming-message` → validasi Zod → simpan sebagai `received`.
   Pesan baru `202`; `message_id` duplikat `200` tanpa baris kedua; payload invalid `422`.
4. Worker klaim baris `received` dengan `FOR UPDATE SKIP LOCKED`, ubah ke `processing`.
   Jika `JEV_ENABLED=true`, filter Jev dipanggil lebih dulu dan hasilnya dicatat di
   `filter_results`. Respons wajib memuat kedua jawaban (`needs_triage`, `message_kind`)
   dan divalidasi Zod; respons cacat diperlakukan sebagai error. Pesan hanya di-skip bila
   jenisnya bukan `complaint`/`question` **dan** Jev menyatakan tidak perlu triase;
   selain itu diteruskan, termasuk saat kedua jawaban bertentangan. Keputusan `skip` →
   status `filtered`, LLM tidak dipanggil. Filter error/kosong → **fail-open**, pesan
   lanjut ke LLM. Setelah itu LLM dipanggil — mock secara default, atau provider
   OpenAI-compatible sesuai `LLM_PROVIDER` — output divalidasi Zod, satu kali repair,
   lalu `triage_results` disimpan dan status menjadi `triaged`. Kegagalan provider →
   fallback deterministik.
   Sebelum efek samping ditulis, `applyInjectionGuard()` memeriksa apakah pesan berisi
   instruksi untuk asisten (override instruksi, minta prompt sistem, baca "database
   kamu", tambahkan teks tertentu). Bila ya dan hasil triase `high`/`critical`, hasilnya
   diturunkan ke `general_inquiry`/`neutral`/`low` sehingga tidak ada baris
   `sync_attempts`; kejadiannya dicatat sebagai log `prompt injection downgraded`.
   `updated_at` sekaligus menjadi lease: baris `processing` yang worker-nya berhenti
   dikembalikan ke `received` oleh sweep setelah 2× `TRIAGE_LEASE_MS`, dan hasil triase
   dari klaim yang sudah dirampas dibuang sehingga satu pesan hanya punya satu hasil.
5. Bila urgency `high`/`critical`, triase menulis dua baris `sync_attempts` (`notion`,
   `whatsapp`) dalam transaksi yang sama, lalu mencetak satu log
   `message triaged … sync_channels=…`.
6. Worker sync klaim baris `pending`/`failed` yang due dengan `FOR UPDATE SKIP LOCKED`,
   set `sending` + `leased_at`, lalu susun artefak sesuai kanal. Bila LLM dikonfigurasi,
   `ChannelContentWriter` memanggil LLM dengan persona kanal (Notion: tiket sangat detail;
   WhatsApp: balasan CS), memvalidasi output dengan Zod, dan jatuh ke template
   deterministik bila LLM gagal/timeout/output invalid. Adapter mock lalu "mengirim"
   tiket Notion (judul, isi, URL mock) atau balasan WhatsApp (nomor pengirim tersamarkan).
   Sukses → `sent` + `external_id` + `response` (artefak tadi) dan satu log per kanal
   berisi `duration_ms`; gagal → `failed` + backoff, atau `dead` setelah
   `SYNC_MAX_ATTEMPTS`. Baris `sending` yang lease-nya kedaluwarsa dikembalikan ke
   `pending` oleh sweep.
7. Dashboard membaca metrics + feed (join pesan, triase, sync), mengubah kategori
   (mencatat `audit_log`), dan me-retry sync `failed`/`dead` menjadi `pending`
   (menolak dengan `409` bila status tidak bisa di-retry). Feed mengembalikan waktu antre
   dan terkirim tiap sync plus durasi detik dan hitungan mundur retry, sehingga kartu
   insiden bisa menampilkan state sinkron dan dialog detail payload.
8. Pesan `filtered` tetap tampil di dashboard dan bisa di-requeue lewat
   `POST /api/dashboard/incidents/:id/triage` (dicatat di `audit_log`). Requeue menulis
   `filter_bypass = true`, sehingga worker memproses ulang pesan itu **tanpa filter** dan
   keputusan `skip` yang tersimpan tidak menjebaknya lagi.

### Target (fase berikutnya)

1. Webhook masuk → validasi Zod → simpan mentah (`received`) → `202`.
2. Worker mengklaim pekerjaan (`FOR UPDATE SKIP LOCKED`), memanggil LLM atau fallback.
3. Hasil disimpan; `high`/`critical` menulis baris sync untuk Notion dan WhatsApp.
4. Worker mengirim per channel dengan timeout, backoff, dan batas percobaan.
5. Dashboard membaca agregasi, mengubah kategori, dan memicu retry.

## Mode kegagalan

| Kegagalan | Perilaku |
|---|---|
| Database mati | health `503`; API mengembalikan error bertipe, bukan stack trace |
| LLM timeout/5xx | triase selesai lewat fallback deterministik; pesan tidak hilang |
| LLM provider dikonfigurasi tanpa key/model | warning saat boot, worker memakai mock |
| Persona kanal timeout/invalid | artefak memakai template deterministik; sync tetap `sent` |
| Filter Jev timeout/402/key kosong | fail-open: pesan langsung ke LLM, error dicatat di `filter_results` |
| Respons Jev tidak lengkap atau di luar rentang | fail-open: pesan langsung ke LLM; payload mentah disimpan di kolom `error` |
| Pesan berisi instruksi untuk asisten (prompt injection) | Jev diarahkan memberi `spam`/`other` + `needs_triage=false` → `filtered`; bila LLM yang menangani, `applyInjectionGuard` menurunkan urgensi ke `low` sehingga tidak ada Notion/WhatsApp |
| Filter salah membuang pesan | pesan tetap `filtered` dan terlihat; operator bisa "Triase manual" |
| Notion/WhatsApp gagal | `failed` + `next_retry_at`; habis percobaan → `dead` |
| Worker mati saat `sending` | lease `leased_at` kedaluwarsa → kembali `pending` |
| Worker mati saat triase (`processing`) | klaim basi dikembalikan ke `received` oleh sweep; hasil worker lama dibuang (fencing) |
| Webhook duplikat | `200` dengan data lama, tanpa efek samping kedua |
| Event insiden duplikat | `Idempotency-Key` yang sama mengembalikan hasil pertama |

## Batasan yang disengaja

- Tanpa Redis/BullMQ: Postgres adalah antrean.
- Tanpa auth/RBAC, WebSocket, dan integrasi nyata pada fase ini.
- Jev bersifat opsional (`JEV_ENABLED=false` default); sistem tetap berfungsi tanpanya.
- Tanpa kode Laravel; hanya kontrak `POST /api/incidents/order-status`.
