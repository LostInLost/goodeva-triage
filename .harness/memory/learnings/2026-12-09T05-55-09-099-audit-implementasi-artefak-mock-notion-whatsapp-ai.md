---
title: "Audit + implementasi artefak mock Notion/WhatsApp (AI-generated)"
type: learning
summary: "Implementasi audit trigger high/critical: adapter mock kini membuat tiket Notion (title/body/url) dan balasan WhatsApp ke nomor tersamarkan, disimpan di sync_attempts.response + tampil di dashboard; 73 test backend dan 16 test frontend lulus, diverifikasi live di compose."
tags: ["ai-usage", "ai-generated", "backend", "frontend", "sync"]
source: "implementasi setelah audit plan disetujui"
confidence: high
scope: project
created_at: "2026-12-09T05:55:09Z"
updated_at: "2026-12-09T05:55:09Z"
---

Hasil implementasi:

Backend:
- `common/mask.ts` + `mask.spec.ts` (table-driven).
- `integrations/sync-adapter.ts`: `SyncPayload.messageText`, `NotionTicket`, `WhatsappReply`, `SyncResponse`, `SyncResult.response`.
- `mock-notion.adapter.ts`: tiket `[URGENCY] kategori — nama`, body pesan + ringkasan, `https://notion.invalid/pages/<externalId>`.
- `mock-whatsapp.adapter.ts`: `to=maskPhone(senderPhone)`, teks balasan Indonesia dengan prioritas (peta low/medium/high/critical → rendah/sedang/tinggi/kritis).
- `sync.repository.ts`: `loadContext` ambil `messageText`; `markSent(id, {externalId, response, now})`.
- `sync.service.ts`: logger sukses/gagal/dead + `next_retry_at`; alur claim/backoff tidak berubah.
- `triage.service.ts`: log `message triaged message_id=… urgency=… source=… sync_channels=…` (butuh `messageId` diteruskan ke `triage()`).
- `dashboard.repository/service`: `SyncRow.response` → `syncs[].response`.
- Schema + migrasi `0003_sync_response` (dibuat via `docker compose ... -v backend/drizzle:/app/drizzle bunx drizzle-kit generate`, karena `run` tanpa mount tidak menulis ke host).
- Test baru: mask, 2 adapter, 2 dashboard e2e, sync e2e diperluas (payload.messageText + response tersimpan) = 73 backend lulus.
- Config: hapus NOTION_MODE/WHATSAPP_MODE (schema, spec, .env.example, README).

Frontend:
- `lib/sync-delivery.ts` + 4 test Vitest; `IncidentCard` menambah baris "Tiket Notion · …" / "Balasan ke … · …" (line-clamp-2).
- 16 test Vitest lulus, typecheck + lint hijau.

Verifikasi live (compose, volume lama): migrasi otomatis menambah kolom `response`; pesan `MSG-AUDIT-CRIT-001` → log `urgency=high … sync_channels=notion,whatsapp` + dua `sync sent` (notion, whatsapp `to=+6281*****001`); DB `sync_attempts.response` berisi tiket + balasan; `GET /api/dashboard/incidents` mengembalikan `response`; DOM dashboard menampilkan "Tiket Notion · [HIGH] bug — Audit Critical" dan "Balasan ke +6281*****001 · Halo Audit Critical…". Pesan low `MSG-AUDIT-LOW-001` → `sync_channels=-`, 0 baris sync. Migrasi dari database kosong (`triage_migration_check`) menghasilkan 4 migrasi + kolom response; volume demo tidak dihapus agar bukti audit lama tetap ada.

Total 89 test lulus (73 backend + 16 frontend).