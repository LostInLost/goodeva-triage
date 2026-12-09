---
title: "Modul ingestion (AI-generated) dan keputusan desainnya"
type: learning
summary: "Modul ingestion dibuat AI: schema Zod E.164/ISO, service safeParse + simpan raw + tangkap 23505 untuk duplikat, controller 202/200/422, repository Drizzle, plus 7 test unit/e2e."
tags: ["ai-usage", "ai-generated", "backend", "ingestion", "goodeva"]
source: "implementasi Fase 1"
confidence: high
scope: project
created_at: "2026-12-08T05:13:04Z"
updated_at: "2026-12-08T05:13:04Z"
---

Modul ingestion Fase 1 yang dihasilkan AI:

- `src/modules/ingestion/ingestion.schema.ts` — Zod: `message_id` 1..128, `sender_phone` regex E.164 `^\+[1-9]\d{7,14}$`, `customer_name` 1..200, `message_text` 1..4000, `timestamp` `z.iso.datetime({ offset: false })`.
- `ingestion.service.ts` — `safeParse`; gagal → `UnprocessableEntityException` 422 berisi path+message; simpan `rawPayload` asli (body mentah, bukan hasil strip); insert ke DB; unique violation 23505 (termasuk `cause`) → ambil baris lama, `duplicate: true`.
- `ingestion.controller.ts` — `POST /webhooks/incoming-message`, `@Res({ passthrough: true })` set 202/200; response `{ duplicate, data }` tanpa membocorkan row ORM.
- `database/repositories/incoming-messages.repository.ts` — satu-satunya akses Drizzle (`findByMessageId`, `insert ... returning`).
- `common/database-errors.ts` — deteksi 23505 di error Drizzle maupun `cause`.

Keputusan desain: validasi dilakukan di service (bukan `nestjs-zod` DTO pipe) agar body mentah tetap bisa disimpan apa adanya dan error 422 konsisten dengan kontrak; pipe global tetap aktif untuk route lain.

Test: `ingestion.schema.spec.ts` (4), `test/ingestion.e2e.spec.ts` (3, pakai `triage_test` + migrasi + truncate), helper `test/helpers/test-database.ts`.

Ditinjau manual: idempotensi, raw payload, status code, dan pemisahan layer.