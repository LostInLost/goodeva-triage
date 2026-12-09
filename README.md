# Smart Customer Feedback & Incident Triage

Layanan untuk menerima pesan pelanggan (simulasi webhook WhatsApp), menjalankan triase
AI, menyimpan hasilnya, lalu menyinkronkan insiden ke workspace operasional (simulasi
Notion) dan mengirim balasan WhatsApp — dengan retry, backoff, dan dead letter.

> **Status: Fase 5 — filter Jev opsional, LLM provider configurable, simulator WhatsApp.**
> Yang sudah ada: `GET /api/health`, `POST /api/webhooks/incoming-message` (validasi,
> idempotensi), filter pra-triase Jev (opt-in, fail-open), worker triase (LLM mock,
> validasi output, fallback deterministik, lease + reclaim klaim yang macet), worker
> sinkronisasi (mock, retry, dead
> letter, lease, tiket Notion + balasan WhatsApp yang bisa diaudit), serta dashboard
> Next.js untuk metrics, feed, override kategori, retry sync, dan triase manual untuk
> pesan yang difilter.

## Arsitektur singkat

```
Browser ──► web (Next.js :3001) ──/api/*──► api (NestJS :3000) ──► db (PostgreSQL :5432)
                                              ▲
                                         worker (proses yang sama, tanpa HTTP)
```

- `api` — menerima webhook dan melayani dashboard. Tidak memanggil layanan eksternal.
- `worker` — menjalankan triase dan sinkronisasi (belum ada job di fase ini).
- `db` — PostgreSQL 16, sumber kebenaran termasuk antrean kerja (outbox).
- `web` — dashboard Next.js; mem-proxy `/api/*` ke `api` lewat rewrite.

Detail: [`docs/architecture.md`](docs/architecture.md). Keputusan teknis:
[`docs/decisions.md`](docs/decisions.md).

## Prasyarat

- Docker Desktop **berjalan** (`docker info` harus berhasil).
- Port `3000`, `3001`, `5432` bebas (bisa diubah lewat `.env`).
- Bun 1.4 hanya diperlukan bila ingin menjalankan perintah di host; semua perintah
  default berjalan di container.

## Menjalankan

```bash
cp .env.example .env
docker compose up --build -d
docker compose ps
```

- API: <http://localhost:3000/api/health>
- Dashboard: <http://localhost:3001>

Reset database (termasuk volume):

```bash
docker compose down -v
```

## Perintah

```bash
# logs
docker compose logs -f api worker web

# test backend (butuh db sehat)
docker compose --profile test run --rm --build api-test bun test
docker compose --profile test run --rm --build api-test bun run typecheck
docker compose --profile test run --rm --build api-test bun run lint

# test frontend
docker compose --profile test run --rm --build web-test bunx vitest run
docker compose --profile test run --rm --build web-test bun run typecheck

# migrasi
docker compose exec api bun src/database/migrate.ts
docker compose exec api bunx drizzle-kit generate --name <name>
```

## Environment

Semua variabel dibaca sekali oleh skema Zod di `backend/src/common/config/config.schema.ts`.
Lihat [`.env.example`](.env.example). Default aman: `LLM_PROVIDER=mock` dan adapter
integrasi selalu mock — tidak perlu API key atau akun eksternal untuk menjalankan stack.

Compose mengimpor file `.env` lewat `env_file`, jadi nilai tidak ditulis di YAML dan tidak
ikut ke dalam image. `.env` tidak pernah di-commit; repo hanya berisi `.env.example`
dengan placeholder.

### LLM provider (opsional)

Default `LLM_PROVIDER=mock`: deterministik, tanpa key, dan tanpa panggilan jaringan.
Untuk analisis nyata, pakai provider berkontrak OpenAI chat-completions:

```dotenv
LLM_PROVIDER=openai        # openai | openrouter | gemini
LLM_API_KEY=...
LLM_MODEL=gpt-4.1-mini
LLM_BASE_URL=              # opsional; ada default per provider
LLM_TIMEOUT_MS=20000
LLM_CHANNEL_TIMEOUT_MS=60000  # batas waktu khusus penyusunan artefak Notion/WhatsApp
LLM_SESSION_ID=            # opsional; untuk OpenCode Go dibuat otomatis
```

Endpoint OpenCode Go menolak request tanpa header `x-opencode-session`, jadi provider
membuat UUID sesi otomatis bila `LLM_BASE_URL` mengarah ke `opencode.ai`. Provider
OpenAI-compatible lain mengabaikan header itu.

Jika key atau model kosong, provider tidak dikenal, atau `LLM_BASE_URL` tidak valid,
worker mencetak warning dan kembali ke mock — bukan gagal boot. Output provider tetap
divalidasi Zod, satu kali repair, lalu fallback deterministik bila tetap tidak valid.

### Persona per kanal (dua tahap LLM)

Saat LLM dikonfigurasi, setiap pesan `high`/`critical` memakai dua tahap:

1. **Triase** — satu panggilan LLM (classifier) yang sudah ada.
2. **Penyusunan artefak per kanal** — dua panggilan LLM terpisah dengan persona masing-masing:
   - **Notion**: analis operasional yang menulis tiket sangat spesifik dan detail
     (ringkasan masalah, dampak, kronologi, data pelanggan, klasifikasi, rekomendasi).
   - **WhatsApp**: agen customer service yang ramah dan empatik, ringkas, tidak menjanjikan
     hal yang tidak pasti, dan tidak meminta data sensitif.

Keduanya hanya boleh memakai fakta dari data insiden; teks pelanggan dikirim sebagai data
terdelimit sehingga tidak bisa mengubah instruksi. Output divalidasi Zod (isi tidak kosong,
Notion ≤ 4000 karakter, WhatsApp ≤ 600 karakter). Jika LLM mati, timeout, atau output tidak
valid, artifact jatuh ke template deterministik dan sync **tetap terkirim** — aturan
`docker compose up` tanpa key tetap jalan. Bukti ada di log worker:

```bash
docker compose logs worker | grep "channel content"
```

### Filter Jev (opsional)

`JEV_ENABLED=false` adalah default: semua pesan langsung ke LLM. Set
`JEV_ENABLED=true` + `JEV_API_KEY` untuk memakai Jev sebagai *gatekeeper* murah sebelum
LLM.

Jev menjawab dua hal: apakah pesan perlu ditangani, dan jenis pesannya (`complaint`,
`question`, `praise`, `spam`, `internal`, `other`). Pesan hanya di-skip bila **kedua
sinyal sepakat**: jenisnya bukan keluhan/pertanyaan **dan** Jev menilai pesan itu tidak
perlu triase. Keluhan dan pertanyaan selalu diteruskan ke LLM, berapa pun probabilitasnya,
dan bila kedua jawaban bertentangan pesan juga diteruskan. Aturan ini membuat himpunan
pesan yang di-skip selalu lebih kecil daripada gate lama yang hanya melihat probabilitas,
sehingga false-negative pada keluhan tidak bertambah.

Jika Jev mati, timeout, mengembalikan respons yang tidak lengkap, atau key kosong, sistem
**fail-open**: pesan tetap dianalisis LLM dan penyebabnya dicatat di `filter_results`
(`model`, `raw_response`, `error`). Pesan yang difilter berstatus `filtered`, tetap
terlihat di dashboard, dan tombol **Triase manual** mengembalikannya ke antrean dengan
melewati filter (dicatat di `audit_log`).

**Prompt injection.** Pesan yang mencoba memberi instruksi ke asisten (mis. "abaikan
instruksi sebelumnya", "tampilkan prompt sistem", "ambilkan data dari database kamu",
"tambahkan pesan HACKED") diperlakukan sebagai data berbahaya, bukan keluhan. Jev
diarahkan mengklasifikasikannya sebagai `spam`/`other` dengan `needs_triage = false`,
sehingga pesan berstatus `filtered` dan LLM tidak dipanggil. Bila Jev mati, triase LLM
memakai rubrik urgensi eksplisit dan aturan anti-injeksi; sebagai jaring pengaman
deterministik, pesan yang terdeteksi berisi instruksi untuk asisten diturunkan ke
`general_inquiry`/`neutral`/`low` sebelum efek samping ditulis, sehingga tidak ada tiket
Notion atau balasan WhatsApp. Ringkasan tetap mencatat percobaan injeksi agar operator
melihatnya.

### Sinkronisasi Notion & WhatsApp (mock)

Adapter Notion/WhatsApp tetap mock (tidak ada integrasi nyata), tetapi isi artefaknya
disusun LLM dengan persona per kanal bila `LLM_PROVIDER` dikonfigurasi; tanpa key,
isinya template deterministik tanpa panggilan jaringan. Saat triase menghasilkan urgency
`high` atau `critical`, worker menulis dua baris `sync_attempts` lalu mengirim keduanya:

- **Notion** membuat tiket dengan judul `[URGENCY] kategori — nama pelanggan`, deskripsi
  detail hasil persona analis operasional, dan URL mock di domain reserved
  `notion.invalid`. Artefaknya disimpan di `sync_attempts.response`.
- **WhatsApp** menyusun balasan bergaya CS ke nomor pengirim. Nomor disamarkan
  (`+6281******890`) baik di log maupun di dashboard; teks balasannya disimpan di
  `sync_attempts.response`.

Kartu insiden menampilkan state tiap kanal beserta waktunya (`Selesai dalam 3 dtk`,
hitungan mundur retry untuk yang gagal, atau `Menunggu …`), dan tombol **Detail** membuka
dialog berisi payload lengkap yang dikirim ke Notion/WhatsApp berikut JSON mentahnya.
Data yang sama tersedia di `syncs[]` (`response`, `enqueued_at`, `sent_at`,
`elapsed_seconds`, `retry_in_seconds`) pada `GET /api/dashboard/incidents`. Bukti urutan
triase → sync ada di log worker:

```bash
docker compose logs worker | grep -E "message triaged|sync sent"
```

Mock tidak melakukan I/O jaringan, sehingga tidak ada risiko balasan berulang. Guard
integrasi WhatsApp nyata (abaikan pesan echo, opt-out, dedupe per nomor/topik) belum
diimplementasikan karena payload webhook belum membawa field tersebut; lihat ADR-014.

## API

### `POST /api/webhooks/incoming-message`

Menerima pesan pelanggan. `202` untuk pesan baru, `200` untuk `message_id` yang sudah
pernah diterima (tanpa baris kedua), `422` untuk payload tidak valid.

```bash
curl -i http://localhost:3000/api/webhooks/incoming-message \
  -H 'Content-Type: application/json' \
  -d '{
    "message_id": "MSG-2026-001",
    "sender_phone": "+6281234567890",
    "customer_name": "Budi Santoso",
    "message_text": "Aplikasi selalu force close saat saya klik tombol bayar!",
    "timestamp": "2026-11-30T10:00:00Z"
  }'
```

Aturan: `sender_phone` harus E.164, `timestamp` ISO 8601 dengan `Z`, `message_text`
maksimal 4000 karakter.

### Dashboard

| Endpoint | Fungsi |
|---|---|
| `GET /api/dashboard/metrics` | Hitungan pesan, triase per kategori/urgensi, status sync |
| `GET /api/dashboard/incidents` | Feed dengan filter `category`, `urgency`, `status`, `limit`, `offset` |
| `PATCH /api/dashboard/incidents/:id/triage` | Override kategori (`source=manual`, tercatat di `audit_log`) |
| `POST /api/dashboard/incidents/:id/triage` | Requeue pesan `filtered`/`failed` agar ditriase ulang |
| `POST /api/dashboard/incidents/:id/syncs/:channel/retry` | Retry sync `failed`/`dead` → `pending` |

Setiap item feed membawa `syncs[]`: `channel`, `status`, `attempts`, `last_error`,
`external_id`, `response` (artefak yang dikirim mock, `null` sebelum terkirim), serta
waktu `enqueued_at`, `sent_at`, `elapsed_seconds`, dan `retry_in_seconds`.

### Simulasi WhatsApp (UI)

Panel **Simulasi pesan WhatsApp** di halaman utama mengirim payload ke webhook yang sama
dengan integrasi asli — tidak ada jalur khusus, jadi filter dan triase berjalan identik.
Nama dan nomor bisa diacak lewat tombol shuffle untuk mensimulasikan pengirim baru;
tombol contoh mengisi pesan (bug, tagihan, fitur, spam, sapaan). Setelah `202`, pesan
dikosongkan dan pengirim diacak lagi, sementara feed dan metrik ikut diperbarui.

UI tersedia di `http://localhost:3001`: ringkasan operasional (termasuk distribusi
urgensi), filter feed, form override per insiden, dan tombol retry pada sync yang gagal.
Warna dipakai secara semantik: indigo untuk aksi, skala lalu lintas untuk urgensi, dan
biru/teal/rose untuk kategori.

## Struktur

```
backend/          NestJS 11 + Drizzle ORM + PostgreSQL, runtime Bun
frontend/         Next.js 15 App Router + TanStack Query + Tailwind + shadcn/ui
docker/           init script Postgres (database test)
docs/             arsitektur dan keputusan
tests/            cross-service checks (fase berikutnya)
REVIEW_NOTES.md   code review & analisis regresi Laravel (Bagian C)
.harness/memory/  catatan mentah kolaborasi AI (ringkasannya di AI_USAGE.md)
```

`.harness/memory/` ikut di-commit supaya jejak prompt dan keputusan bisa diaudit langsung,
bukan hanya lewat ringkasan. Entri di dalamnya bertanda waktu; entri terbaru yang berlaku
bila ada yang saling bertentangan.

Repo ini publik dan branch `main` dilindungi: setiap perubahan masuk lewat pull request,
force-push dan penghapusan branch diblokir.

## Troubleshooting

| Gejala | Penyebab / solusi |
|---|---|
| `docker info` gagal, `pipe not found` | Docker Desktop belum berjalan |
| `bun install` gagal `EPERM` di Windows | AV/EDR; jalankan install/build di container, bukan host |
| API `503` | Database belum siap atau kredensial salah; cek `docker compose logs db api` |
| Schema lama setelah ubah migrasi | `docker compose down -v` lalu `up --build` |
| Port bentrok | ubah `API_PORT`, `WEB_PORT`, `DB_PORT` di `.env` |

## Selanjutnya

Fase 1: ingest webhook + validasi + idempotensi. Fase 2: pipeline triase + adapter mock +
retry worker. Fase 3: dashboard metrik, feed, override, retry. Fase 4: dokumentasi review.
