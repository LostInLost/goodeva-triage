---
title: "Implementasi gerbang Jev dua sinyal + bypass requeue (AI-generated)"
type: learning
summary: "Implementasi Jev dua sinyal: gate-policy + korpus 32 kasus + Zod pada respons + filter factory + kolom filter_bypass; backend 115 test lulus di container, vitest harus lewat Docker karena rolldown Windows gagal."
tags: ["ai-usage", "ai-generated", "backend", "tests", "jev"]
source: "sesi 2026-12-09"
confidence: high
scope: project
created_at: "2026-12-09T11:25:52Z"
updated_at: "2026-12-09T11:25:52Z"
---

Implementasi AI-generated untuk perbaikan filter Jev (lihat ADR-018/019).

File:
- Baru: `backend/src/modules/triage/filter/gate-policy.ts` (fungsi murni `gateDecision`), `gate-policy.spec.ts`, `jev.filter.spec.ts` (ditulis ulang), `filter.factory.ts` + `filter.factory.spec.ts`, `backend/test/fixtures/filter-corpus.ts` (32 kasus berlabel).
- Diubah: `filter-provider.ts` (`confidence` -> `needsTriageProbability`), `jev.filter.ts` (skema Zod `jevResponseSchema`, throw `jev response invalid: <200 char payload>`), `triage.module.ts` (pakai `createTriageFilter`), `triage.service.ts` (applyFilter menerima baris pesan, gerbang, log `message filtered`/`triage filter bypassed`, `TriageService.requeue` dihapus), `triage.repository.ts` (requeueForTriage dihapus), `database/schema.ts` + `drizzle/0004_filter_bypass.sql` (`filter_bypass boolean default false`), `dashboard.repository.ts` (requeue set bypass + guard status), `dashboard.service.ts` (409 bila requeue gagal), `incident-card.tsx` (copy "peluang perlu triase"), `triage.e2e.spec.ts` (6 test baru), `dashboard.e2e.spec.ts` (assert filter_bypass).

Verifikasi:
- Host: `bun test` backend 115 pass (set TEST_DATABASE_URL ke localhost:5432/triage_test).
- Container: `docker compose --profile test run --rm --build api-test bun test` -> 115 pass, 0 fail.
- Typecheck backend lolos memakai TypeScript lokal 5.9.3 (`bun node_modules/typescript/bin/tsc --noEmit`). Catatan: `bun run typecheck` di host memakai tsc lain (TS 6) dan memunculkan TS5107 — jalankan di container untuk hasil kanonik.
- Vitest di host gagal karena isu rolldown/Windows (sesuai pitfalls AGENTS); verifikasi lewat container `web-test`.

Catatan implementasi: `gateDecision` awalnya hanya mengizinkan skip untuk {spam,praise,internal}, sehingga `other` + probabilitas rendah ikut ditriase. Diubah agar konsisten dengan tabel plan: skip = `!needsTriage && kind not in {complaint,question}`, sehingga sapaan `other` tetap dihemat.