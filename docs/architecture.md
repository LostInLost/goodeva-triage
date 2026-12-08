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
| `web` | Menampilkan metrik/feed, memicu override & retry lewat API | Menyimpan state server |

## Model data

| Tabel | Fungsi | Kunci |
|---|---|---|
| `incoming_messages` | Pesan mentah yang diterima | `message_id` unik |
| `triage_results` | Hasil triase terstruktur | satu baris per pesan |
| `sync_attempts` | Antrean outbox per channel | unik (`message_id`,`channel`), indeks klaim (`status`,`next_retry_at`) |
| `incident_events` | Event dari aplikasi Laravel | `idempotency_key` unik |
| `audit_log` | Jejak aksi manual | indeks (`entity_type`,`entity_id`) |

Enum yang dipakai: `triage_category`, `triage_sentiment`, `triage_urgency`,
`message_status`, `triage_source`, `sync_channel`, `sync_status`.

## Alur

### Sekarang (Fase 4)

1. `GET /api/health` → cek `select 1` ke database.
2. Database tidak tersedia → `503` dengan `db: down`.
3. `POST /api/webhooks/incoming-message` → validasi Zod → simpan sebagai `received`.
   Pesan baru `202`; `message_id` duplikat `200` tanpa baris kedua; payload invalid `422`.
4. Worker klaim baris `received` dengan `FOR UPDATE SKIP LOCKED`, ubah ke `processing`,
   panggil LLM (default mock), validasi output dengan Zod, satu kali repair, lalu simpan
   `triage_results` dan ubah status ke `triaged`. Kegagalan provider → fallback
   deterministik dengan `source = fallback`.
5. Bila urgency `high`/`critical`, triase menulis dua baris `sync_attempts` (`notion`,
   `whatsapp`) dalam transaksi yang sama.
6. Worker sync klaim baris `pending`/`failed` yang due dengan `FOR UPDATE SKIP LOCKED`,
   set `sending` + `leased_at`, panggil adapter. Sukses → `sent` + `external_id`;
   gagal → `failed` + backoff, atau `dead` setelah `SYNC_MAX_ATTEMPTS`. Baris `sending`
   yang lease-nya kedaluwarsa dikembalikan ke `pending` oleh sweep.
7. Dashboard membaca metrics + feed (join pesan, triase, sync), mengubah kategori
   (mencatat `audit_log`), dan me-retry sync `failed`/`dead` menjadi `pending`
   (menolak dengan `409` bila status tidak bisa di-retry).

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
| Notion/WhatsApp gagal | `failed` + `next_retry_at`; habis percobaan → `dead` |
| Worker mati saat `sending` | lease `leased_at` kedaluwarsa → kembali `pending` |
| Webhook duplikat | `200` dengan data lama, tanpa efek samping kedua |
| Event insiden duplikat | `Idempotency-Key` yang sama mengembalikan hasil pertama |

## Batasan yang disengaja

- Tanpa Redis/BullMQ: Postgres adalah antrean.
- Tanpa auth/RBAC, WebSocket, dan integrasi nyata pada fase ini.
- Tanpa kode Laravel; hanya kontrak `POST /api/incidents/order-status`.
