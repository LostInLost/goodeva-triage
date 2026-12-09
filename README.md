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

- Docker Desktop (atau Docker Engine + Compose v2) **berjalan** — `docker info` harus berhasil.
- Port `3000` (API), `3001` (dashboard), dan `5432` (Postgres) bebas; semuanya bisa
  diubah lewat `.env`.
- Ruang disk ±2 GB untuk image dan volume database.
- Bun 1.4 hanya diperlukan untuk perintah tertentu di host (mis. membuat migrasi baru);
  menjalankan stack dan test berjalan di container.

## Instalasi & menjalankan

1. **Clone repo** (publik, tanpa autentikasi):

   ```bash
   git clone https://github.com/LostInLost/goodeva-triage.git
   cd goodeva-triage
   ```

2. **Siapkan `.env`** dari template:

   ```bash
   cp .env.example .env          # PowerShell: Copy-Item .env.example .env
   ```

   Yang perlu dicek: `POSTGRES_PASSWORD` harus **sama** dengan password di `DATABASE_URL`
   dan `TEST_DATABASE_URL`. Tidak ada API key yang wajib — tanpa key, LLM dan integrasi
   memakai mock.

3. **Jalankan stack** (build pertama 2–5 menit):

   ```bash
   docker compose up --build -d
   ```

   `api` menerapkan migrasi database otomatis sebelum listen. Seed demo **tidak** otomatis.

4. **Verifikasi**:

   ```bash
   docker compose ps                                 # api/worker/web/db healthy
   curl -s http://localhost:3000/api/health          # {"status":"ok",...}
   ```

   - API health: <http://localhost:3000/api/health>
   - Dashboard: <http://localhost:3001>

5. **(Opsional) Isi data demo**:

   ```bash
   docker compose exec api bun dist/database/seed.js
   ```

6. **Kirim pesan uji** ke webhook yang sama dengan integrasi WhatsApp:

   ```bash
   curl -i http://localhost:3000/api/webhooks/incoming-message \
     -H 'Content-Type: application/json' \
     -d '{"message_id":"MSG-DEMO-1","sender_phone":"+6281234567890","customer_name":"Budi Santoso","message_text":"Aplikasi force close saat saya klik tombol bayar!","timestamp":"2026-11-30T10:00:00Z"}'
   ```

   `202` berarti pesan masuk antrean; beberapa detik kemudian worker men-triasenya:

   ```bash
   docker compose logs worker | grep -E "message triaged|sync sent"
   ```

7. **Menghentikan atau reset**:

   ```bash
   docker compose down       # stop, data tetap
   docker compose down -v    # stop + hapus volume (database kosong lagi)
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

# terapkan migrasi manual (api sudah melakukannya saat start)
docker compose exec api bun dist/database/migrate.js

# buat migrasi baru — butuh Bun 1.4 di host agar file tersimpan di backend/drizzle/
cd backend && bun node_modules/drizzle-kit/bin.cjs generate --name <nama-migrasi>
```

CI (GitHub Actions, [`.github/workflows/tests.yml`](.github/workflows/tests.yml)) menjalankan
dua perintah test yang sama: backend lewat `api-test` dan frontend lewat `web-test`.

## Environment

Semua variabel dibaca sekali oleh skema Zod di
[`backend/src/common/config/config.schema.ts`](backend/src/common/config/config.schema.ts);
daftar lengkap dengan nilai default ada di [`.env.example`](.env.example).

**Minimum agar jalan:** salin `.env.example` apa adanya. Tidak ada API key yang wajib —
`LLM_PROVIDER=mock` dan adapter integrasi selalu mock, jadi stack tetap berfungsi penuh
tanpa akun eksternal.

Compose mengimpor file `.env` lewat `env_file`, jadi nilai tidak ditulis di YAML dan tidak
ikut ke dalam image. `.env` tidak pernah di-commit; repo hanya berisi `.env.example`
dengan placeholder.

### Database dan port (harus konsisten)

| Variabel | Default | Dibaca oleh | Catatan |
|---|---|---|---|
| `POSTGRES_USER` | `postgres` | container `db` | user database |
| `POSTGRES_PASSWORD` | `change-me-local` | container `db` | **sama** dengan password di dua URL di bawah |
| `POSTGRES_DB` | `triage` | container `db` | database utama |
| `DATABASE_URL` | `postgres://postgres:change-me-local@db:5432/triage` | api, worker | host `db` (nama service compose), bukan `localhost` |
| `TEST_DATABASE_URL` | `...@db:5432/triage_test` | test backend | database uji dibuat oleh `docker/postgres/init-test-db.sql` |
| `DB_PORT` | `5432` | compose | port host untuk Postgres |

### Service dan UI

| Variabel | Default | Dibaca oleh | Catatan |
|---|---|---|---|
| `PORT` | `3000` | api | port listen di dalam container |
| `API_PORT` | `3000` | compose | port host untuk API |
| `WEB_PORT` | `3001` | compose | port host untuk dashboard |
| `API_ORIGIN` | `http://api:3000` | build frontend | target rewrite `/api/*`; compose memakai build arg ini, `bun run dev` memakai `http://localhost:3000` |
| `LOG_LEVEL` | `info` | api, worker | `debug` \| `info` \| `warn` \| `error` |
| `NODE_ENV` | `development` | — | compose menimpanya menjadi `production` |

### Tuning worker

| Variabel | Default | Arti |
|---|---|---|
| `TRIAGE_POLL_MS` | `1000` | jeda polling antrean triase |
| `TRIAGE_LEASE_MS` | `60000` | lease klaim triase; baris `processing` lebih tua dari 2× nilai ini dikembalikan ke `received` |
| `SYNC_POLL_MS` | `1000` | jeda polling antrean sync |
| `SYNC_LEASE_MS` | `60000` | lease klaim sync; baris `sending` basi dikembalikan ke `pending` |
| `SYNC_MAX_ATTEMPTS` | `5` | batas percobaan sebelum status `dead` |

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

**Bentuk `LLM_BASE_URL`.** Isinya harus **root API** (berakhir di versi seperti `/v1`),
bukan endpoint `…/chat/completions`. Slash di akhir dan endpoint yang terlanjur disalin
penuh dinormalisasi otomatis, sedangkan query string (`?api-version=…`) ditolak dengan
pesan jelas karena klien tidak bisa memenuhinya.

| Provider | `LLM_BASE_URL` |
|---|---|
| OpenAI | `https://api.openai.com/v1` (default) |
| OpenRouter | `https://openrouter.ai/api/v1` (default) |
| Gemini (endpoint OpenAI-compatible) | `https://generativelanguage.googleapis.com/v1beta/openai` (default) |
| OpenCode Go | `https://opencode.ai/inference/go/v1` |
| Ollama / vLLM / LM Studio / gateway internal | `<host>/v1` |

`LLM_PROVIDER` hanya menerima `openai`, `openrouter`, `gemini`, atau `mock`. Untuk
endpoint OpenAI-compatible lain (self-hosted, proxy, gateway perusahaan), pilih `openai`
atau `openrouter` lalu isi `LLM_BASE_URL` sendiri. Yang **tidak** didukung: Azure OpenAI
(butuh path deployment dan `api-version`), API native Gemini/Anthropic yang bukan
chat-completions, dan header autentikasi selain `Authorization: Bearer`.

| Variabel | Wajib saat LLM nyata | Keterangan |
|---|---|---|
| `LLM_PROVIDER` | ya | `mock` (default) \| `openai` \| `openrouter` \| `gemini` |
| `LLM_API_KEY` | ya | kosong → kembali ke mock |
| `LLM_MODEL` | ya | nama model provider |
| `LLM_BASE_URL` | tidak | opsional; default per provider; harus root API, tanpa query string |
| `LLM_TIMEOUT_MS` | tidak | default `20000`, batas waktu triase |
| `LLM_CHANNEL_TIMEOUT_MS` | tidak | default `60000`, batas waktu penyusunan artefak Notion/WhatsApp |
| `LLM_SESSION_ID` | tidak | opsional; untuk OpenCode Go dibuat otomatis |

Perilaku saat konfigurasi tidak lengkap atau salah:

- `LLM_API_KEY` atau `LLM_MODEL` kosong → worker mencetak warning dan memakai mock;
  stack tetap boot.
- `LLM_PROVIDER` di luar daftar, `LLM_BASE_URL` bukan URL valid, atau `LLM_BASE_URL`
  berisi query string → **boot gagal** dengan pesan `Invalid environment: …` (gagal cepat,
  bukan diam-diam memakai provider salah).
- `LLM_SESSION_ID` wajib UUID bila diisi.

Output provider tetap divalidasi Zod, satu kali repair, lalu fallback deterministik bila
tetap tidak valid.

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

| Variabel | Wajib saat Jev aktif | Keterangan |
|---|---|---|
| `JEV_ENABLED` | ya | `false` (default) berarti semua pesan langsung ke LLM |
| `JEV_API_KEY` | ya | kosong + `JEV_ENABLED=true` → warning, fail-open ke LLM |
| `JEV_BASE_URL` | tidak | default endpoint OpenCode Go |
| `JEV_MODEL` | tidak | default `jev-1.14` |
| `JEV_SESSION_ID` | tidak | opsional; dibuat otomatis untuk OpenCode Go |
| `JEV_TIMEOUT_MS` | tidak | default `15000` |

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
