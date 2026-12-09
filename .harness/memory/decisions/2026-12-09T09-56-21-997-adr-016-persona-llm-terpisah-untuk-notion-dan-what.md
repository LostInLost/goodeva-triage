---
title: "ADR-016 — Persona LLM terpisah untuk Notion dan WhatsApp"
type: decision
summary: "ADR-016: tahap LLM kedua per kanal dengan persona terpisah (Notion tiket detail, WhatsApp CS), output divalidasi Zod dan fail-open ke template; transport chat-completions disatukan di integrations dan LLM_CHANNEL_TIMEOUT_MS default 60 dtk."
tags: ["ai-usage", "ai-decision", "backend", "sync"]
source: "implementasi persona kanal"
confidence: high
scope: project
created_at: "2026-12-09T09:56:21Z"
updated_at: "2026-12-09T09:56:21Z"
---

Konteks: artefak sync sebelumnya template deterministik (pesan + ringkasan). Kebutuhan baru: tiket Notion detail/spesifik dan balasan WhatsApp bergaya CS — dua pekerjaan berbeda yang tidak bisa dipenuhi satu prompt triase.

Keputusan (ADR-016):
- Tahap kedua sebelum kirim: `ChannelContentWriter` (integrations/channel-content.writer.ts) dengan dua persona prompt terpisah (Notion: analis operasional, struktur ringkasan/dampak/kronologi/data pelanggan/klasifikasi/rekomendasi; WhatsApp: agen CS ramah, empatik, ringkas, tanpa janji pasti/permintaan data sensitif).
- Data pelanggan dikirim sebagai JSON terdelimit di pesan user; system prompt menegaskan itu data bukan instruksi. Output divalidasi Zod (≤4000 Notion, ≤600 WA), code fence dilepas, temperature 0.3.
- Fail-open: provider mock/key kosong/timeout/5xx/output invalid → template deterministik, sync tetap sent.
- Transport chat-completions disatukan di `integrations/chat-completions.client.ts`, dipakai classifier triase + writer; resolusi env bersama `common/config/llm.ts` (DEFAULT_LLM_BASE_URLS, auto session OpenCode).
- Env baru `LLM_CHANNEL_TIMEOUT_MS` default 60_000, terpisah dari LLM_TIMEOUT_MS 20_000 (Notion terukur 21–44 dtk; 20 dtk membuat selalu fallback).

Alternatif ditolak: satu prompt dua artefak (persona & fallback tercampur), template saja (tidak memenuhi kebutuhan), retry otomatis (biaya/latensi; fallback lebih aman), kredensial per kanal (persona dari prompt, bukan provider).

Konsekuensi: 3 panggilan LLM per pesan high/critical (triage + 2 kanal), Notion ~21–44 dtk, WhatsApp ~5–6 dtk; tetap di bawah lease 60 dtk/reclaim 120 dtk. Compose tanpa key tetap offline (template). Bukti di log `channel content generated|fallback` + `sync_attempts.response`.