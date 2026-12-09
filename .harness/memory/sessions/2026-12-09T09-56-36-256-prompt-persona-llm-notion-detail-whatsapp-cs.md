---
title: "Prompt: persona LLM Notion detail & WhatsApp CS"
type: session
summary: "Prompt: panggil LLM lagi untuk persona Notion (tiket sangat detail) dan WhatsApp (balasan CS); target writer per kanal, transport chat-completions bersama, timeout kanal, fallback template, dan ADR-016."
tags: ["ai-usage", "ai-prompt", "backend", "sync"]
source: "sesi fitur persona kanal"
confidence: high
scope: project
created_at: "2026-12-09T09:56:36Z"
updated_at: "2026-12-09T09:56:36Z"
---

Prompt user (kutipan): "Untuk notion dan whatsapp tolong bisa panggil LLM lagi untuk mengatur persona masing-masing tugas. Notion identik spesifik/detail sekali, untuk Whatsapp berperilaku seperti CS."

Target file:
- backend/src/common/config/llm.ts + llm.spec.ts (baru; resolusi env bersama)
- backend/src/modules/integrations/chat-completions.client.ts (baru; transport tunggal)
- backend/src/modules/triage/llm/openai-compatible.provider.ts + llm-provider.factory.ts (pakai client/resolusi bersama)
- backend/src/modules/integrations/channel-content.writer.ts, channel-content.factory.ts, channel-content.spec.ts (baru)
- backend/src/modules/integrations/mock-notion.adapter.ts, mock-whatsapp.adapter.ts (+spec)
- backend/src/modules/sync/sync.module.ts (writer dari ConfigService)
- backend/src/common/config/config.schema.ts (+spec): LLM_CHANNEL_TIMEOUT_MS
- .env.example, README.md, docs/architecture.md, docs/decisions.md (ADR-016), AI_USAGE.md

Keputusan utama: dua persona prompt terpisah, validasi Zod, fail-open ke template; tidak ada env/kredensial baru per kanal; timeout khusus karena Notion butuh 21–44 dtk. Branch `feat/channel-personas`.