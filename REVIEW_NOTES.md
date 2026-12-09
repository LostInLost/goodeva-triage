# Review Notes — Bagian C: Code Review & Regression Check (Laravel)

Dokumen ini menjawab tiga pertanyaan tinjauan pada PR integrasi aplikasi utama
(`OrderStatusController::updateStatus`) dengan layanan AI Triage. Setiap bagian dimulai
dari pokok jawaban, lalu detail teknis yang mendukungnya.

## Ringkasan jawaban

| # | Pertanyaan | Pokok jawaban |
|---|---|---|
| 1 | Risiko production bila `notifyIncident()` langsung dirilis | Data status sebenarnya terupdate, tetapi karena AI Triage Client down, exception dilempar dan respons menjadi error (mis. 500) — kegagalan yang terlihat sebagai gagal padahal berhasil |
| 2 | Dampak regresi pada notifikasi WhatsApp | Bisa terjadi **double notification/balasan** untuk satu chat, sehingga pelanggan melihat dua jawaban berbeda |
| 3 | Checklist & saran perbaikan | Tambahkan transaksi atomik, panggil AI Triage sebagai **job queue** dengan retry, dan kirim logging eksternal (mis. Sentry) saat terjadi error agar bisa dilacak |

---

## 1. Risiko production: data terupdate tetapi respons error

**Pokok jawaban.** Risiko utamanya bukan tiket gagal dibuat, melainkan **kegagalan yang
menyamar**. `$order->save()` sudah commit, lalu `notifyIncident()` melempar exception
karena layanan AI down. Exception itu dihandel menjadi error response (mis. 500), padahal
perubahan status sudah tersimpan dengan baik. Pemanggil menerima "gagal" untuk operasi
yang sebenarnya berhasil.

**Detail alur.**

1. `$order->save()` (baris 28) menulis status tanpa transaksi yang membungkusnya.
2. `sendWhatsApp()` (baris 31–36) mengirim notifikasi untuk transisi ke `delayed`.
3. `notifyIncident()` (baris 39–43) dipanggil sinkron di request path.
4. Exception dari langkah 3 menghentikan method sebelum `response()->json(...)` (baris
   45–48) tercapai → error handler mengembalikan 500.

**Kenapa ini berbahaya.** Pemanggil tidak bisa membedakan "status gagal disimpan" dari
"status tersimpan tetapi integrasi gagal". Yang terjadi berikutnya:

- **Retry dari pemanggil** memanggil ulang `notifyIncident`. Guard
  `delayed && $oldStatus !== 'delayed'` menahan WhatsApp kedua, tetapi tidak menahan
  insiden kedua karena tidak ada `Idempotency-Key`.
- **Metrik menyesatkan.** Error rate endpoint naik sementara order tetap benar; alarm
  palsu membuat tim berhenti mempercayai metrik.
- **Perbaikan yang salah.** Godaan terdekat adalah menelan exception dengan `try/catch`
  agar respons 200 — integrasi lalu mati diam-diam, tanpa tiket dan tanpa jejak.

**Varian yang tidak terlihat sebagai exception.** Pertanyaan mencakup kondisi *lambat*,
bukan hanya *down*: request bisa menggantung mengikuti latensi AI sampai batas
SAPI/FPM (`request_terminate_timeout`), sehingga 500 datang dari luar aplikasi. Varian
lain: klien timeout lalu retry padahal layanan AI sudah memproses event pertama —
duplikat terjadi tanpa satu pun exception.

**Asumsi yang perlu diverifikasi tim Laravel.** Apakah `AiTriageClient::notifyIncident()`
benar-benar melempar exception saat gagal. Jika ia menelan error, gejalanya berubah
menjadi sukses palsu tanpa tiket — lebih buruk, bukan lebih baik.

**Arah perbaikan (detail pada bagian 3).** Efek samping dikeluarkan dari request path:
transaksi singkat untuk status + outbox, pengiriman lewat job dengan timeout dan retry
terbatas, `Idempotency-Key` per transisi, respons tidak bergantung pada hasil integrasi.

---

## 2. Dampak regresi pada notifikasi WhatsApp

**Pokok jawaban.** Risiko paling utama adalah **double notification atau balasan** untuk
satu chat, sehingga terlihat aneh karena pelanggan menerima dua jawaban berbeda, misalnya:

> "Terima kasih sudah melaporkan"
> "Kami akan cek lebih lanjut"

untuk satu percakapan yang sama.

**Mekanisme yang perlu dipisahkan.** Double-reply tidak punya satu penyebab; masing-masing
butuh perbaikan berbeda:

| Mekanisme | Penyebab | Perbaikan |
|---|---|---|
| Dua pemilik | `NotificationService` (Laravel) dan layanan AI Triage sama-sama mengirim ke nomor pelanggan yang sama untuk event yang sama | Matriks kepemilikan: satu pengirim per jenis pesan |
| Retry pasca-gagal | 500/timeout pada bagian 1 membuat pengirim mengulang, tanpa idempotensi | Kunci idempotensi per event, bukan per percobaan |
| Guard transisi lemah | `delayed && $oldStatus !== 'delayed'` tidak menahan `delayed → processing → delayed`; dua request bersamaan lolos guard yang sama karena tidak ada lock/versi | Keputusan kirim berbasis transisi yang tercatat + penguncian |
| Tanpa catatan bersama | Tidak ada pihak yang tahu pesan apa yang sudah terkirim ke nomor itu | Catatan pengiriman dengan identifier unik per kejadian (lihat 2.1) |

**Detail yang memperparah kesan "aneh".**

- **Nada bertabrakan.** Pesan transaksional menyatakan fakta ("pesanan #… mengalami
  keterlambatan"), balasan AI menyatakan tindakan ("sudah kami teruskan ke tim"). Untuk
  satu kejadian, pelanggan membaca dua janji yang tidak saling tahu.
- **Konteks balasan salah.** Balasan otomatis layanan AI dirancang untuk **pesan
  pelanggan** (keluhan), bukan untuk **event status order**. Template deterministik kami
  berbunyi "Halo {nama}, laporan Anda dengan prioritas {urgensi} sudah kami terima …" —
  kalimat "laporan Anda" tidak tepat untuk event yang tidak dilaporkan pelanggan.
- **Urutan tidak dijamin.** Pesan transaksional dikirim sinkron, balasan AI dikirim
  asinkron oleh worker; balasan bisa datang sebelum atau sesudah, sehingga percakapan
  bisa terbaca terbalik.
- **Identitas nomor pengirim.** Jika keduanya memakai nomor bisnis yang sama, pelanggan
  melihat satu bot dengan dua skrip. Jika nomornya berbeda, terlihat seperti dua
  perusahaan yang sama-sama mengirim.
- **Opt-out tidak dibagi.** Jika pelanggan berhenti berlangganan lewat satu jalur, jalur
  lain tetap mengirim. Pada layanan kami, dedupe per `(phone, topik, window)` dan flag
  opt-out masih berupa aturan, belum ada implementasi yang bisa dibagi ke Laravel.
- **Bug template existing.** `"Halo{$order->customer_name}, …"` (baris 34) kehilangan
  spasi sehingga menjadi "HaloBudi, …" — memperkuat kesan pesan otomatis yang tidak rapi.

### 2.1 Pengecekan identifier unik notifikasi

**Pokok jawaban.** Sebagai penanganan double, tambahkan pengecekan identifier unik: bila
notifikasi WhatsApp untuk kejadian itu sudah pernah dikirim, pengirim berikutnya tidak
mengirim notifikasi lagi.

Detail penerapannya:

- **Identifier = identitas kejadian, bukan waktu.** Misalnya
  `order:{id}:{old_status}->{new_status}`. Disimpan per kanal pada tabel
  `notification_sends` dengan unique index `(event_key, channel)` — setara dengan pola
  `sync_attempts` unik per `(message_id, channel)` yang sudah kami pakai.
- **Klaim dulu, baru kirim.** Jangan cek-lalu-kirim (read-then-write) karena dua pemanggil
  bisa sama-sama lolos pemeriksaan. Lakukan `INSERT` klaim di dalam transaksi; pemanggil
  yang berhasil menyisipkan baris adalah satu-satunya yang berhak mengirim, yang kena
  unique constraint melewati pengiriman.
- **Dua fase.** `pending` saat diklaim, `sent` setelah provider menerima. Jika pengiriman
  gagal, baris tetap `pending` supaya percobaan berikutnya masih bisa mengirim. Jika
  proses mati setelah provider menerima tetapi sebelum status `sent`, masih ada celah
  duplikat — karena itu idempotensi di sisi provider (message id/`Idempotency-Key`
  pengiriman) tetap dipakai bila tersedia.
- **Tetapkan siapa yang mengalah.** Contoh: pesan transaksional Laravel menang, balasan
  otomatis layanan AI di-suppress untuk event yang sama; kebalikannya bila channel
  dipusatkan di layanan AI. Tanpa presedensi, pengecekan hanya memindahkan balapan.
- **Catatannya harus dibaca kedua pengirim.** Jika database kedua sistem terpisah,
  catatan tinggal di pemilik channel (atau satu endpoint "sudah dinotifikasi?"), bukan
  di dua tempat yang tidak sinkron.
- **Beda dengan `Idempotency-Key` ke layanan AI.** Key itu mencegah insiden kedua;
  catatan identifier ini mencegah pesan kedua. Keduanya dibutuhkan dan tidak saling
  menggantikan.
- **Test:** dua pemanggil bersamaan untuk event yang sama → tepat satu pesan; retry
  setelah gagal → tetap satu pesan.

**Rekomendasi.** Dua lapis, bukan salah satu: **struktural** — tetapkan satu pemilik
pesan per jenis event (Laravel tetap pengirim transaksional untuk event order, layanan AI
hanya membuat tiket); **teknis** — catatan identifier unik di atas menahan pengiriman
kedua, termasuk dari retry dan request bersamaan.

---

## 3. Checklist dan saran perbaikan

**Pokok jawaban.** Tambahkan transaksi atomik agar alur berjalan utuh, panggil AI Triage
sebagai job queue dengan retry, dan kirim logging eksternal (mis. Sentry) saat AI Triage
error agar bisa dilacak.

### 3.1 Transaksi atomik

Detail penerapannya:

- Satu `DB::transaction` membungkus **validasi → update status → insert baris outbox
  (niat kirim)**. Setelah commit, status dan kewajiban mengirim tersimpan bersama: tidak
  ada update tanpa niat kirim, tidak ada niat kirim tanpa update.
- **Jangan** membungkus panggilan HTTP di dalam transaksi. Tiga alasan: lock dan koneksi
  tertahan selama latensi jaringan; kegagalan HTTP akan me-rollback status padahal pesan
  WhatsApp sudah terkirim (efek eksternal tidak bisa di-rollback); transaksi panjang
  memicu timeout/deadlock.
- Notifikasi WhatsApp yang sudah ada juga dipindahkan ke job yang dijalankan
  **setelah commit** (`afterCommit`), supaya tidak ada pesan terkirim untuk transaksi
  yang akhirnya dibatalkan.
- Bila update status bisa bersamaan, tambahkan penguncian baris (`lockForUpdate`) atau
  pemeriksaan versi agar tidak ada dua keputusan kirim untuk satu transisi.

### 3.2 Job queue untuk AI Triage + retry

- Buat job tersendiri (mis. `NotifyAiTriage`) dan lepaskan dari request path; endpoint
  order kembali hanya mengurus DB.
- **Timeout eksplisit** per percobaan (mis. 3–5 detik), jauh di bawah batas request
  pengguna.
- **Backoff eksponensial** + batas percobaan, lalu `failed()` menuju dead-letter
  (`failed_jobs`/tabel sendiri) dan alert. "Retry berkelanjutan" tanpa batas membuat job
  berputar selamanya saat layanan AI mati, menutup worker, dan kegagalan tidak pernah
  menjadi status akhir yang terlihat.
- **Idempotensi**: kirim `Idempotency-Key` deterministik per transisi
  (mis. `order:{id}:{old}:{new}:{occurred_at}`). Tanpa ini, retry menciptakan insiden
  kedua.
- Cegah job ganda untuk transisi yang sama (`ShouldBeUnique`/lock per order).
- Pastikan `retry_after` queue lebih besar dari timeout job agar percobaan tidak
  dijalankan dua kali oleh worker berbeda.
- Respons API tidak menunggu hasil job; kegagalan integrasi tidak boleh mengubah hasil
  bisnis.

### 3.3 Logging eksternal saat AI Triage error

- Kirim exception job ke Sentry (atau logger terpusat) dengan konteks: `order_id`,
  `old_status` → `new_status`, `idempotency_key`, `attempt`, `queue`, `duration_ms`,
  kelas dan pesan exception.
- **Masking data pribadi**: nomor pelanggan di-mask, `customer_name` tidak dikirim ke
  layanan logging eksternal.
- **Hindari noise**: laporkan setelah percobaan terakhir atau pakai fingerprint
  `order_id` + transisi, supaya 5 retry menjadi satu isu, bukan lima.
- Tambahkan metrik dan alarm (tingkat kegagalan job, latensi, kedalaman queue) — log
  saja tidak membangunkan orang saat layanan AI mati.
- Catat juga hasil sukses/replay agar bisa dibuktikan bahwa event benar-benar sampai.

### Checklist pre-release

- [ ] Transaksi: status + baris outbox commit bersamaan; efek eksternal setelah commit.
- [ ] AI Triage dipanggil lewat job, bukan di request path.
- [ ] Timeout, backoff, batas percobaan, dan dead-letter terpasang.
- [ ] `Idempotency-Key` deterministik dikirim; replay tidak menambah insiden.
- [ ] Exception job terkirim ke Sentry dengan konteks dan tanpa PII.
- [ ] Metrik + alarm untuk kegagalan job dan latensi `updateStatus`.
- [ ] Satu pemilik pesan WhatsApp untuk event order (tidak ada double reply).
- [ ] Catatan pengiriman dengan unique `(event_key, channel)`; klaim sebelum kirim.
- [ ] Test: AI down (endpoint tetap sukses), AI lambat (latensi terjaga), kirim dua kali
      (satu insiden, satu pesan), `status` tidak valid (ditolak tanpa efek samping), dua
      update bersamaan (satu notifikasi).

---

## 4. Detail temuan pendukung pada snippet

Temuan berikut mendukung tiga jawaban di atas dan perlu diperbaiki dalam PR yang sama.

| Lokasi | Temuan | Menguatkan |
|---|---|---|
| Baris 24 | `Order::findOrFail($orderId)` tanpa route-model binding dan tanpa otorisasi per order | Risiko keamanan pada endpoint yang sama |
| Baris 27 | `$request->input('status')` tidak divalidasi; nilai `null`/array/string bebas masuk kolom | Kegagalan "berhasil tersimpan tetapi salah" |
| Baris 31–36 | Guard hanya `delayed && old !== 'delayed'`; tidak menahan status berayun maupun request bersamaan | Double notification (bagian 2) |
| Baris 34 | `"Halo{$order->customer_name}"` kehilangan spasi | Kualitas pesan pelanggan |
| Baris 39–43 | Panggilan eksternal sinkron tanpa timeout/retry/breaker | Risiko production (bagian 1) |
| Baris 45–48 | `'data' => $order` mengembalikan model Eloquent mentah | Kontrak API bocor mengikuti skema DB |
| — | Tidak ada test dan tidak ada feature flag untuk integrasi baru | Rollout/rollback |

---

## 5. Asumsi dan batasan

Repo ini tidak memuat kode Laravel, jadi tidak ada yang dijalankan untuk review ini.
Asumsi yang dipakai:

1. `status` berupa kolom string tanpa enum/cast DB.
2. Endpoint dapat dipanggil tanpa policy per order.
3. `AiTriageClient` memakai klien HTTP tanpa timeout eksplisit dan melempar exception.
4. `NotificationService::sendWhatsApp` mengirim pesan sungguhan dan tidak memeriksa
   opt-out di pemanggil.
5. Tidak ada queue/outbox untuk integrasi ini saat ini.

Kontrak integrasi yang dipakai dokumen ini (desain, ADR-005): `POST /api/incidents/order-status`
dengan header `Idempotency-Key`; dedupe berdasarkan key tersebut; replay mengembalikan
hasil pertama; penerima membalas `202` untuk event baru dan `200` untuk replay; payload
tidak membawa field versi.

**Batasan tambahan.** Klaim tentang batas waktu PHP-FPM dan perilaku default klien HTTP
adalah ekspektasi, bukan hasil pengukuran di lingkungan production; keduanya perlu
diverifikasi dengan konfigurasi yang sebenarnya.
