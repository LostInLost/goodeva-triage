---
title: "Terbuka: kontrak POST /api/incidents/order-status hanya ada di dokumen (ADR-005 + tabel incident_events), belum ada modul/controller di backend; AGENTS.md menyebutnya seolah sudah ada. Pilihannya: bangun modul tipis (validasi + dedupe Idempotency-Key + 202) atau perbaiki klaim dokumen."
type: task
summary: "Terbuka: kontrak POST /api/incidents/order-status hanya ada di dokumen (ADR-005 + tabel incident_events), belum ada modul/controller di backend; AGENTS.md menyebutnya seolah sudah ada. Pilihannya: bangun modul tipis (validasi + dedupe Idempotency-Key + 202) atau perbaiki klaim dokumen."
tags: ["menunggu-konfirmasi", "goodeva", "incidents", "contract"]
source: "inspection of backend/src/modules + docs"
confidence: high
scope: project
created_at: "2026-12-09T12:08:20Z"
updated_at: "2026-12-09T12:08:20Z"
---

Saat menulis `REVIEW_NOTES.md` ditemukan: `backend/src/modules/incidents/` tidak ada (tidak pernah ada di history git). Yang ada hanya tabel `incident_events` + indeks unik `idempotency_key` (schema + migration 0000) dan klaim di `AGENTS.md` invariant 2, `docs/architecture.md` (mode kegagalan + batasan), serta `docs/decisions.md` ADR-005.

Artinya: kontrak penerima event Laravel belum bisa dipanggil. Dua opsi: (A) bangun modul tipis — Zod payload, wajib `Idempotency-Key`, insert/ dedupe `incident_events`, balas `202`/`200` replay, plus 3–4 test; (B) perbaiki klaim dokumen agar tidak menyatakan endpoint ada.

Belum diputuskan; menunggu arahan pemilik repo. Perubahan API butuh approval (AGENTS §9).