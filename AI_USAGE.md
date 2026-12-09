# AI Usage

Dokumen ini merangkum penggunaan AI Coding Assistant selama pengerjaan. Isinya
dikompilasi dari catatan persistent memory proyek (entri bertag `ai-usage`) pada akhir
setiap milestone, bukan ditulis ulang dari ingatan.

Catatan mentah yang menjadi sumber dokumen ini ikut di-commit di `.harness/memory/`
agar bisa diaudit langsung tanpa harus percaya pada ringkasan ini.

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
| "Coba audit, harusnya kalau chat nya setelah di triase muncul sebagai High atau Critical, dia akan membuat trigger notion dan whatsapp mock api…" | Audit jalur sync + perbaikan artefak mock (ADR-014) |
| "tolong cek drizzle boundary, harusnya di impor ke repository bukan di module" | Audit + pemindahan repository ke `database/repositories/` + pagar ESLint (ADR-015) |
| "select kategorinya selalu tidak memilih sesuai dengan kategori yang diberikan setelah triase… select malah pilih umum bukan bug" | Perbaikan sinkronisasi state kartu insiden + test regresi komponen |
| "Bisa tambahkan state sinkron ke notion dan whatsapp gak? … tambahkan dialog detail agar bisa baca full data yang dikirim notion ataupun whatsapp" | Durasi sync per kanal + dialog payload lengkap |
| "Untuk notion dan whatsapp tolong bisa panggil LLM lagi untuk mengatur persona masing-masing tugas. Notion identik spesifik/detail sekali, untuk Whatsapp berperilaku seperti CS" | Dua tahap LLM dengan persona per kanal + fallback template (ADR-016) |
| "gak, kan pengenku jev itu untuk classify mana chat yang urgensi, mana yang spam, baru nanti kalau sesuai kondisi bisa dilanjutkan ke LLM atau tidak sama sekali" | Gerbang Jev dua sinyal, validasi respons, dan bypass requeue manual (ADR-018, ADR-019) |
| "Apakah injeksi reverse engineering prompt sudah di antisipasi? lihat screenshot" + "harusnya kefilter jev atau LLM(kalau jev mati)" | Audit prompt injection, perbaikan tiga lapis, dan bukti tanpa efek samping (ADR-020) |
| "oke lanjut ke konfigurasi LLM, apakah url base sudah stabil apabila base url nya tidak dari OPENCODE?" | Audit resolusi `LLM_BASE_URL` + normalisasi URL + koreksi klaim README |
| "oke sekarang tambahkan github action untuk pipeline cek, running test aja" | Workflow `tests`: test backend + frontend lewat compose, tanpa lint/typecheck |

Bagian ini diperbarui saat milestone berikutnya; tidak ada prompt yang dicantumkan tanpa
catatan di memory.

## 3. Bagian yang dihasilkan AI

- Scaffold backend/frontend Fase 0: konfigurasi, health module, skema Drizzle, Dockerfile,
  compose, dan dokumen.
- Komponen UI awal: `button.tsx` ditulis mengikuti pola shadcn; `badge.tsx` diambil dari
  registry `@shadcn` lewat MCP/CLI lalu dirapikan manual.
- Modul ingestion Fase 1: schema Zod, service idempotensi, controller, repository, dan
  test (unit + e2e) — ditinjau manual terhadap kontrak brief.
- Modul triase Fase 2: interface `LlmProvider`, mock provider, parser JSON + code fence,
  fallback deterministik, repository claim `SKIP LOCKED`, worker polling, dan test
  skenario 4–8.
- Modul sync Fase 3: adapter Notion/WhatsApp mock, kebijakan backoff + dead letter,
  claim/lease `SKIP LOCKED`, enqueue dari triase untuk urgency tinggi, dan test
  skenario 9–12 serta 15.
- Modul dashboard Fase 4: endpoint metrics/feed/override/retry, komponen Next.js
  (metrics cards, feed, filter, form override, tombol retry), dan test skenario 13–14.
- Redesign visual dashboard: sistem token OKLCH (indigo + skala urgensi lalu lintas),
  ringkasan operasional dengan distribusi urgensi, kartu insiden berwarna semantik,
  status API ringkas, dan verifikasi kontras WCAG.
- Restrukturisasi kartu insiden: dua zona (konten di kiri, rail aksi/sinkronisasi di
  kanan; menumpuk dengan divider di mobile), status chip hanya untuk status non-final,
  dan retry sync dipindah ke dekat status channel.
- Filter pra-triase Jev (opsional): `JevFilter` + token `TRIAGE_FILTER`, tabel
  `filter_results`, status `filtered`, fail-open saat filter mati/error, serta requeue
  manual dari dashboard (endpoint + tombol "Triase manual").
- Simulator WhatsApp di dashboard: form nama/nomor (bisa diacak), pesan + preset, pratinjau
  gelembung chat, dan POST ke webhook yang sama; sukses `202` mengosongkan pesan dan
  mengacak pengirim, lalu metrik/feed di-invalidate. Helper murni ditest Vitest (E.164,
  UUID, timestamp UTC).
- LLM provider OpenAI-compatible (openai/openrouter/gemini) + factory dari env; fallback
  ke mock bila key/model kosong, prompt menaruh pesan pelanggan sebagai data, tanpa
  `max_tokens` untuk model reasoning. 8 test provider/factory memakai `fetch` palsu.
- Verifikasi LLM nyata lewat OpenCode Go (`beam-contributor`): endpoint menolak request
  tanpa `x-opencode-session`, jadi provider membuat UUID sesi otomatis untuk base URL
  `opencode.ai` (atau memakai `LLM_SESSION_ID`). Pesan uji tersimpan `source=llm`,
  ringkasan Indonesia, sync `high` terkirim, dan prompt injection tidak mengubah kontrak.
- Mapping label UI terpusat di `frontend/src/lib/labels.ts` (kategori, urgensi, sentimen,
  status, status/channel sync, jenis filter, sumber). Chip dan dropdown memakai label
  Indonesia; nilai enum mentah tetap dipakai untuk query/API. 3 test Vitest memastikan
  semua enum punya label dan tidak ada kategori mentah yang tampil.
- Audit jalur `high`/`critical` → sync: enqueue, retry, dan dead letter sudah benar, tetapi
  adapter mock hanya mengembalikan id. Perbaikan: `SyncPayload.messageText`,
  `SyncResult.response` (`NotionTicket`/`WhatsappReply`), kolom `sync_attempts.response`,
  `maskPhone` untuk nomor, log `message triaged`/`sync sent`, tampilan artefak di kartu
  dashboard, dan penghapusan `NOTION_MODE`/`WHATSAPP_MODE` yang mati (ADR-014). Test baru:
  `mask.spec.ts`, 2 spec adapter, 2 test dashboard e2e, perluasan sync e2e, dan
  `sync-delivery.test.ts` di frontend. Verifikasi live: pesan high menghasilkan tiket
  Notion + balasan WhatsApp tersamarkan di DB/API/DOM, pesan low tidak menghasilkan sync.
- Pengetatan batas Drizzle (ADR-015): `dashboard`/`sync`/`triage` repository dipindah ke
  `src/database/repositories/`, tipe nilai kolom diturunkan dari skema
  (`$inferSelect`) sehingga lapisan database tidak mengimpor kontrak module, dan
  `no-restricted-imports` di ESLint menolak `drizzle-orm`/`database/schema` di luar
  `src/database/`. Nama kelas, wiring DI, query, dan kontrak HTTP tidak berubah.
- Perbaikan kartu insiden: select kategori tidak lagi menyalin nilai pertama ke state
  lokal, tetapi memakai draft operator di atas kategori server. Ditambah test regresi
  komponen (Testing Library) yang terbukti gagal pada kode lama, alias `@` dan cleanup
  otomatis di setup Vitest.
- State sinkron per kanal: feed dashboard kini mengembalikan `enqueued_at`, `sent_at`,
  `elapsed_seconds`, dan `retry_in_seconds` yang dihitung server (`sync-timing.ts`), kartu
  menampilkan durasi/hitungan mundur retry, dan tombol **Detail** membuka dialog payload
  lengkap (tiket Notion / balasan WhatsApp) plus JSON mentah. Dialog memakai primitive
  `Dialog` dari paket `radix-ui` yang sudah terpasang, jadi tidak ada dependency baru.
  Log worker menambahkan `duration_ms` per pengiriman.
- Persona per kanal (ADR-016): `ChannelContentWriter` memanggil LLM dengan dua system
  prompt terpisah — Notion sebagai analis operasional (tiket terstruktur: ringkasan,
  dampak, kronologi, data pelanggan, klasifikasi, rekomendasi) dan WhatsApp sebagai agen
  CS (ramah, empatik, tidak menjanjikan hal tidak pasti). Output divalidasi Zod, code fence
  dilepas, dan kegagalan apa pun jatuh ke template deterministik tanpa menggagalkan sync.
  Transport chat-completions disatukan di `integrations/chat-completions.client.ts` dan
  dipakai juga oleh classifier triase; resolusi env bersama di `common/config/llm.ts`.
  Env baru `LLM_CHANNEL_TIMEOUT_MS` (default 60 dtk). Test baru: `channel-content.spec.ts`
  (persona, output ber-fence, output invalid, galat provider, fallback deterministik) dan
  `llm.spec.ts`.
- Gerbang filter Jev (ADR-018, ADR-019): `gateDecision()` adalah fungsi murni yang
  meng-skip pesan hanya bila `kind` bukan `complaint`/`question` **dan** filter menyatakan
  tidak perlu triase; `kind` kini benar-benar dipakai, bukan sekadar dicatat. Respons Jev
  divalidasi Zod (kedua jawaban wajib, `noul` 0–1) sehingga payload cacat memicu fail-open,
  bukan `skip` diam-diam. `confidence` diganti nama internalnya menjadi
  `needsTriageProbability` dan copy dashboard menjadi "peluang perlu triase". Requeue
  manual menulis `filter_bypass` (migration `0004_filter_bypass`) agar triase manual tidak
  terjebak keputusan `skip` lama. Korpus 32 kasus di
  `backend/test/fixtures/filter-corpus.ts` dipakai bersama oleh spec gerbang dan spec
  JevFilter.
- Pertahanan prompt injection (ADR-020): kriteria Jev menandai percobaan memberi
  instruksi sebagai non-actionable, system prompt triase mendapat rubrik urgensi dan
  aturan anti-injeksi, dan `applyInjectionGuard()` menurunkan `high`/`critical` menjadi
  `general_inquiry`/`neutral`/`low` sebelum `sync_attempts` ditulis. `classifyMessage()`
  (fallback + provider mock) memakai detector yang sama. Test baru: `triage.injection.spec.ts`,
  dua kasus fallback, dua e2e (filtered lewat Jev, downgrade tanpa sync), serta assertion
  prompt di spec provider dan spec Jev.
- Normalisasi base URL LLM: `normalizeLlmBaseUrl()` di `chat-completions.client.ts`
  memangkas semua slash di akhir dan menghapus `/chat/completions` yang terlanjur
  ditempel, sedangkan query string ditolak (juga di skema Zod). Spec baru:
  `chat-completions.client.spec.ts` (normalisasi, endpoint ganda, query, header sesi
  OpenCode vs non-OpenCode) dan satu kasus `config.schema.spec.ts`.
- CI `.github/workflows/tests.yml`: satu job menyalin `.env.example` → `.env`, menjalankan
  suite backend lewat profil compose `api-test`, suite frontend lewat `web-test`, lalu
  membersihkan stack. Memakai perintah kanonik AGENTS §4 supaya image, Postgres, dan
  database `triage_test` sama dengan lokal; tanpa lint, typecheck, build, atau deploy.

## 4. Bug dan kekurangan yang ditemukan & diperbaiki manual

| Gejala | Akar masalah | Perbaikan | Verifikasi |
|---|---|---|---|
| API & worker gagal start, log hanya `[ZodError]` | `LLM_BASE_URL=""` dari compose ditolak `z.url()` | preprocess string kosong → `undefined`; error env dibuat terbaca | `docker compose up` → healthy |
| API mati saat database di-restart | `pg.Pool` melempar event `error` tanpa handler | `pool.on('error')` + `connectionTimeoutMillis` | stop db → `503`, start db → `200` |
| Worker restart terus (`exit 0`) | context Nest tanpa handle apa pun | ping DB saat start + heartbeat interval | `docker compose ps` → `Up` stabil |
| Test e2e tidak pernah jalan | `.dockerignore` mengecualikan `test/`; nama `*-spec.ts` tidak cocok pola Bun | hapus exclusion, rename `*.spec.ts` | 3 test lulus |
| `badge.tsx` gagal typecheck | CLI menulis `import { cn } from "cn"` | ganti ke `@/lib/utils` | typecheck + lint + build lulus |
| Compose membawa kredensial default | fallback `postgres:postgres` di YAML dan `.env.example` | hapus fallback; `env_file: .env` + placeholder `change-me-local` | `docker compose config` lulus; env container terisi dari `.env`; image tanpa `.env` |
| `NOTION_MODE`/`WHATSAPP_MODE` tidak berpengaruh apa pun | env divalidasi & didokumentasikan, tetapi `sync.module.ts` selalu menyuntikkan mock | hapus kedua env dari skema, spec, `.env.example`, README sampai ada adapter real | typecheck + 73 test backend lulus |
| Notion/WhatsApp "terkirim" tanpa bukti tiket/balasan | adapter mock hanya mengembalikan string id; `senderPhone` diabaikan; worker tidak mencetak log | adapter membangun artefak deterministik + `sync_attempts.response` + log terstruktur + tampilan dashboard (ADR-014) | DB, API, log, dan DOM diperiksa untuk pesan high dan low |
| Tiga repository Drizzle hidup di `src/modules/*/` dan mengimpor `drizzle-orm` + `database/schema` | repository dibuat di dekat service-nya saat fase dashboard/sync/triase, tanpa penegak aturan layout; pemindahan apa adanya akan membalik arah dependensi | pindah ke `src/database/repositories/`, tipe enum turunan skema, bentuk input dideklarasikan repository, aturan ESLint `no-restricted-imports` (ADR-015) | tsc + lint 0 dengan uji negatif `eslint --stdin` pada `src/modules/probe.ts`; Docker: 73 test lulus, typecheck + lint container 0 |
| Setelah triase, select kategori tetap "Umum" dan tombol "Simpan kategori" muncul padahal operator tidak mengubah apa pun | `useState(triage?.category ?? 'general_inquiry')` hanya menyalin nilai saat mount; kartu sudah mount ketika pesan masih `received` (`triage = null`), jadi hasil triase yang datang lewat refetch tidak pernah masuk ke state | ganti state salinan dengan draft operator: `draftCategory` + `category = draft ?? triage?.category ?? 'general_inquiry'`; tambah test regresi komponen | test komponen gagal pada kode lama dan lulus pada kode baru; live browser: kartu mount untriaged → 14 dtk kemudian select "Bug", tanpa tombol Simpan, "Kategori sesuai."; 18 test Vitest + typecheck + lint hijau |
| Persona Notion selalu jatuh ke template saat LLM nyata dipakai | tahap penyusunan kanal memakai `LLM_TIMEOUT_MS` (20 dtk) milik classifier, sedangkan tiket detail butuh 21–44 dtk pada provider uji | env terpisah `LLM_CHANNEL_TIMEOUT_MS` (default 60 dtk) untuk tahap kanal | probe langsung mengukur 21,5 dtk; setelah perubahan log `channel content generated channel=notion source=llm latency_ms=34532 chars=1474` dan `sync sent … duration_ms=34534` |
| "Triase manual" tidak pernah men-triase pesan yang difilter | worker menjalankan filter lagi setelah requeue; `saveFilterResult` mengembalikan keputusan `skip` pertama, status tidak diubah, baris tertahan `processing` lalu di-reclaim berulang | kolom `incoming_messages.filter_bypass` di-set saat requeue; worker melewati filter untuk pesan itu; query requeue dibatasi status `filtered`/`failed` (ADR-019) | e2e `bypasses the filter when a filtered message is requeued manually`: status `triaged`, LLM 1 panggilan, filter 0 panggilan, entri `audit_log`; 115 test backend lulus di container |
| Pesan prompt injection menghasilkan tiket Notion + balasan WhatsApp | Jev tidak punya kriteria injeksi sehingga menjawab `other`/`needs_triage=0.76`; prompt LLM tidak punya rubrik urgensi sehingga memilih `high` | kriteria Jev diperluas, system prompt diberi rubrik + aturan anti-injeksi, dan `applyInjectionGuard` menurunkan urgensi sebelum efek samping (ADR-020) | e2e `downgrades an injection attempt so no ticket or reply is sent` (0 baris `sync_attempts`, urgensi `low`) dan `filters an injection attempt the filter classifies as other`; live: log `prompt injection downgraded`, dashboard tanpa sync |
| `LLM_BASE_URL` non-OpenCode rapuh, dan README menjanjikan fallback ke mock untuk konfigurasi invalid | Klien hanya memangkas satu slash lalu selalu menempel `/chat/completions` (suffix dobel, `//` tersisa); skema menerima query string sehingga path disisipkan setelah query; `envSchema` sebenarnya menolak `LLM_PROVIDER`/`LLM_BASE_URL` invalid saat boot, bukan fallback | `normalizeLlmBaseUrl()` + `refine` query pada skema + test; README membedakan gagal boot vs fallback mock, menambah tabel provider dan batasan (Azure/native non-chat-completions) | 136 test backend lulus di container (10 spec baru), typecheck + lint 0 |

- Diverifikasi manual: versi paket (Nest 11 vs 12, Next 15 vs 16) dan kompatibilitas
  `nestjs-zod`; hasilnya dikunci di `package.json` + `bun.lock`.
- Diverifikasi manual: konfigurasi decorator Bun (`emitDecoratorMetadata` harus langsung
  di `tsconfig.json`) dan larangan `bun build` untuk Nest.

## 5. Yang tidak dikerjakan AI

- Keputusan akhir stack, ruang lingkup, dan prioritas fase.
- Analisis dan kesimpulan review Laravel (ditulis di `REVIEW_NOTES.md` pada fase 4).
