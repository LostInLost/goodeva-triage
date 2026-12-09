---
title: "Implementasi persona LLM Notion/WhatsApp (AI-generated)"
type: learning
summary: "Persona per kanal AI-generated: ChannelContentWriter memanggil LLM kedua dengan prompt Notion (tiket detail) dan WhatsApp (CS), validasi Zod + fallback template, transport chat-completions disatukan di integrations, LLM_CHANNEL_TIMEOUT_MS 60 dtk; 92 test backend hijau dan verifikasi live hy4-flash (Notion 34,5 dtk/1474 char, WA 5,5 dtk/292 char)."
tags: ["ai-usage", "ai-generated", "backend", "sync"]
source: "implementasi persona kanal"
confidence: high
scope: project
created_at: "2026-12-09T09:56:29Z"
updated_at: "2026-12-09T09:56:29Z"
---

Implementasi persona per kanal (AI-generated):

File baru:
- `common/config/llm.ts` + spec: `DEFAULT_LLM_BASE_URLS`, `resolveLlmConnection()` (null untuk mock/lengkap; auto UUID sesi untuk base URL opencode.ai).
- `integrations/chat-completions.client.ts`: satu transport POST /chat/completions (Bearer, x-opencode-session, tanpa max_tokens, AbortSignal.timeout, temperature arg, error "X responded with N" / "returned an empty completion"). `OpenAiCompatibleProvider` triase kini mendelegasikan ke client ini (baseUrl/sessionId/name getter dipertahankan; test provider lama tetap lulus).
- `integrations/channel-content.writer.ts`: interface `ChannelContentWriter { name, write({channel,payload}) }`; `DeterministicChannelContentWriter` (template lama; fungsi `deterministicNotionBody`, `deterministicWhatsappText` diekspor); `LlmChannelContentWriter` (persona prompts, JSON data terdelimit, strip code fence, Zod max 4000/600, log `channel content generated|fallback`).
- `integrations/channel-content.factory.ts`: `createChannelContentWriter(settings, logger)` → template bila mock/incomplete (warn bila provider non-mock tapi key/model kurang), selain itu Llm writer.
- `channel-content.spec.ts`: 10 test (deterministik, factory mock, warning config, persona Notion/WA, fence, output kosong/terlalu panjang, provider error).

Perubahan:
- `mock-notion.adapter.ts` / `mock-whatsapp.adapter.ts` menerima writer via constructor; menambah test fake writer (adapter merangkai title/url/to + memakai teks writer; test lama body diganti).
- `sync.module.ts`: SYNC_ADAPTERS useFactory(inject ConfigService) membangun writer dari LLM_* + LLM_CHANNEL_TIMEOUT_MS.
- `config.schema.ts`: `LLM_CHANNEL_TIMEOUT_MS` default 60_000 (+ spec, .env.example, README).
- Docs: README (dua tahap LLM, env), architecture (flow + failure row), decisions ADR-016.

Verifikasi: 92 test backend lulus, typecheck+lint hijau. Live dengan provider nyata (hy4-flash):
- Notion: `channel content generated channel=notion source=llm latency_ms=34532 chars=1474`, tiket ber-heading "## Ringkasan masalah … ## Rekomendasi tindak lanjut", semua data tidak tersedia ditandai, nomor tersamarkan.
- WhatsApp: `channel content generated channel=whatsapp source=llm latency_ms=5486 chars=292`, teks CS empatik, tanpa janji waktu/kompensasi.
- Sebelum env timeout ditambah: Notion SELALU fallback pada 20 dtk (terukur 21,5 dtk); WhatsApp 5,4 dtk sukses.
- Dialog Detail di UI menampilkan body persona lengkap (3.380 chars) + timing `Selesai dalam 35 dtk`.

Catatan: kadar verbosity Notion dekat batas 4000; provider bisa lambat (21–44 dtk), karena itu timeout default 60 dtk dan worker lease/reclaim (60/120 dtk) masih aman.