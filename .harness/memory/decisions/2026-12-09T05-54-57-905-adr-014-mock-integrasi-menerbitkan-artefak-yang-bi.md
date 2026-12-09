---
title: "ADR-014 — Mock integrasi menerbitkan artefak yang bisa diaudit"
type: decision
summary: "ADR-014: mock sinkronisasi kini menerbitkan artefak yang bisa diaudit (tiket Notion title/body/url, balasan WhatsApp to/text) dan menyimpannya di kolom baru sync_attempts.response jsonb; NOTION_MODE/WHATSAPP_MODE dihapus, nomor telepon disamarkan via maskPhone."
tags: ["ai-usage", "ai-decision", "backend", "sync"]
source: "audit + implementasi Fase 5 (trigger high/critical)"
confidence: high
scope: project
created_at: "2026-12-09T05:54:57Z"
updated_at: "2026-12-09T05:54:57Z"
---

Konteks audit: `NOTION_MODE`/`WHATSAPP_MODE` divalidasi tapi tidak pernah dibaca (module selalu menyuntikkan mock), dan adapter mock hanya mengembalikan id sehingga "Notion membuat tiket" / "WhatsApp membalas ke pengirim" tidak punya bukti (tanpa judul/isi tiket, tanpa tujuan/teks balasan, `senderPhone` diabaikan, worker tidak log).

Keputusan:
- `SyncPayload` membawa `messageText`; `SyncResult` = `{ externalId, response }` dengan `NotionTicket { title, body, url }` atau `WhatsappReply { to, text }`.
- Kolom baru `sync_attempts.response jsonb NULL` menyimpan respons provider mock; migrasi `0003_sync_response`.
- Feed dashboard mengekspos `syncs[].response`; kartu insiden menampilkan "Tiket Notion · …" / "Balasan ke +62… · …".
- `maskPhone` (common/mask.ts) menyamarkan nomor di log dan artefak; nomor penuh tetap hanya di `incoming_messages`.
- Worker log: `message triaged … sync_channels=…`, `sync sent/failed/dead channel=… message_id=… external_id=… [to=…] next_retry_at=…`.
- URL tiket memakai TLD reserved `notion.invalid`.
- `NOTION_MODE`/`WHATSAPP_MODE` dihapus dari schema, spec, .env.example, README sampai ada adapter real.
- Fault injection ADR-006 dikoreksi: hanya di test (adapter palsu), bukan runtime.

Alternatif ditolak: server mock HTTP terpisah (permukaan HTTP tanpa nilai uji), hitung ulang artefak di feed (drift), log saja tanpa persistensi (hilang saat restart).

Konsekuensi: retry/backoff/dead letter/lease tidak berubah; guard WhatsApp nyata (echo/opt-out/dedupe) belum ada karena payload webhook belum membawa field tersebut; mock tidak I/O jaringan sehingga tidak bisa loop.