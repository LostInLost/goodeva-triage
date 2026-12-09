---
title: "Reclaim klaim triase basi + fencing hasil (AI-generated)"
type: learning
summary: "AI-generated: sweep triage reclaim_updated_at + fencing processing->triaged + filter first-decision-wins; 4 test baru, suite 96 pass, live log \"reclaimed 1 stale triage row(s)\" lalu triaged; tidak ada perubahan skema."
tags: ["ai-usage", "ai-generated", "backend", "triage", "reliability"]
source: "dsh"
confidence: high
scope: project
created_at: "2026-12-09T10:32:36Z"
updated_at: "2026-12-09T10:32:36Z"
---

Prompt pengguna (ringkas): "buat plan tambal nya, untuk review notes nanti saja" — menambal celah pesan triase tertahan di processing saat worker mati; REVIEW_NOTES.md ditunda.

Yang dihasilkan AI (di-review dan diuji):
- backend/src/database/repositories/triage.repository.ts: reclaimStale(now, leaseMs), saveResult -> boolean dengan update kondisional processing->triaged (fencing), saveFilterResult -> 'triage'|'skip' dengan onConflictDoNothing.
- backend/src/modules/triage/triage.service.ts: Clock, reclaimStale(leaseMs), buang hasil klaim basi tanpa markFailed, applyFilter memakai keputusan tersimpan.
- backend/src/modules/triage/triage.worker.ts: reclaim saat start + tiap lease/2, env TRIAGE_LEASE_MS (default 60000).
- backend/src/modules/triage/triage.module.ts: provider Clock.
- backend/src/common/config/config.schema.ts + .env.example: TRIAGE_LEASE_MS.
- backend/test/helpers/test-database.ts: insertIncomingMessage menerima status/updatedAt.
- backend/test/triage.e2e.spec.ts: 4 test (reclaim basi, klaim segar tidak dirampas, hasil klaim basi dibuang, filter keputusan pertama menang).
- docs: architecture.md (alur + tabel kegagalan), decisions.md ADR-017, AGENTS.md invariant 12, README status.

Verifikasi manual: suite 96 pass 0 fail; typecheck/lint/build exit 0 di container api-test; live: insert processing dengan updated_at -10 menit -> log worker "reclaimed 1 stale triage row(s)" 30 dtk kemudian "message triaged message_id=LIVE-RECLAIM-1"; baris uji dihapus lagi.

Batasan: tidak ada hitungan percobaan reclaim; pesan yang selalu membuat worker crash akan direclaim berulang (visible di log). Review_NOTES.md dan endpoint incidents belum dikerjakan.
