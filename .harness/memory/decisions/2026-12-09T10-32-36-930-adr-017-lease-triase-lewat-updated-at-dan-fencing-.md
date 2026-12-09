---
title: "ADR-017 — Lease triase lewat updated_at dan fencing hasil"
type: decision
summary: "ADR-017: klaim triase memakai updated_at sebagai lease; processing yang lebih tua dari 2x TRIAGE_LEASE_MS dikembalikan ke received oleh sweep; hasil worker yang klaimnya dirampas dibuang oleh update kondisional processing->triaged (fencing), filter_results ditulis onConflictDoNothing dengan keputusan pertama menang."
tags: ["goodeva", "adr-017", "triage", "lease", "reliability", "backend"]
source: "dsh"
confidence: high
scope: project
created_at: "2026-12-09T10:32:36Z"
updated_at: "2026-12-09T10:32:36Z"
---

Konteks: claimNext() hanya mengambil status received dan requeue manual hanya filtered/failed, sehingga worker yang mati setelah klaim meninggalkan pesan processing selamanya (invariant 12 sebelumnya hanya untuk sync_attempts).

Keputusan:
- updated_at pada incoming_messages menjadi lease (claim sudah menulisnya).
- TriageRepository.reclaimStale(now, leaseMs): processing dengan updated_at < now - 2*TRIAGE_LEASE_MS -> received.
- TriageWorker: reclaim saat start + tiap lease/2 (default TRIAGE_LEASE_MS=60000, ambang 120 dtk > beban normal ~55 dtk).
- Fencing: saveResult melakukan UPDATE ... SET status='triaged' WHERE id=? AND status='processing' RETURNING id di dalam transaksi; 0 baris -> return false, tidak menulis triage_results/sync_attempts. Worker lama hanya log "triage discarded ... reason=claim-reclaimed" tanpa markFailed.
- Filter aman diulang: saveFilterResult memakai onConflictDoNothing dan mengembalikan keputusan tersimpan (keputusan pertama menang), sehingga status tidak berubah jadi filtered oleh percobaan kedua.
- Tanpa migrasi; kontrak HTTP tidak berubah; env baru TRIAGE_LEASE_MS.

Alternatif ditolak: kolom leased_at baru (migrasi tanpa manfaat), reclaim ke failed (butuh manual), tabel antrean triase terpisah (duplikasi), sweep tanpa fencing (hasil ganda/unique violation).

Konsekuensi: pesan crash-loop akan direclaim berulang dan terlihat di log warn; tidak ada hitungan percobaan karena butuh kolom baru. Test: 4 test baru di test/triage.e2e.spec.ts; verifikasi live lewat worker log "reclaimed 1 stale triage row(s)" lalu pesan triaged.
