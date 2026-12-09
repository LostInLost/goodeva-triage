---
title: "Prompt: audit trigger Notion/WhatsApp untuk High/Critical"
type: session
summary: "Prompt: audit apakah High/Critical memicu Notion (ticket issue) dan WhatsApp (balas ke nomor pengirim); hasil audit menemukan trigger sudah jalan tapi mock hampa, lalu diperbaiki pada adapter sync, skema sync_attempts.response, dashboard, dan config."
tags: ["ai-usage", "ai-prompt", "backend", "sync"]
source: "sesi audit + implementasi"
confidence: high
scope: project
created_at: "2026-12-09T05:55:34Z"
updated_at: "2026-12-09T05:55:34Z"
---

Prompt user (ringkas): "Coba audit, harusnya kalau chat nya setelah di triase muncul sebagai High atau Critical, dia akan membuat trigger notion dan whatsapp mock api: Notion untuk membuat ticket issue, Whatsapp untuk membalas ke nomor pengirim."

Tindakan: audit statis + bukti live (docker compose ps, query SQL, GET /api/dashboard/incidents, log worker) lalu implementasi perbaikan setelah plan disetujui.

Target file yang diubah:
- backend/src/modules/integrations/{sync-adapter.ts,mock-notion.adapter.ts,mock-whatsapp.adapter.ts}
- backend/src/common/mask.ts (baru)
- backend/src/modules/sync/{sync.repository.ts,sync.service.ts}
- backend/src/modules/triage/triage.service.ts (log)
- backend/src/database/schema.ts + backend/drizzle/0003_sync_response.sql
- backend/src/modules/dashboard/{dashboard.repository.ts,dashboard.service.ts}
- frontend/src/lib/{sync-delivery.ts (baru),api/types.ts}, frontend/src/features/dashboard/incident-card.tsx
- backend/src/common/config/config.schema.ts, .env.example, README.md, docs/{architecture.md,decisions.md}

Temuan audit yang penting: trigger high/critical sebenarnya sudah jalan (6 baris sent untuk 6 pesan pasca-Fase-3; 3 pesan critical tanpa sync adalah data Fase 2), tetapi adapter mock hampa (hanya id), WhatsApp mengabaikan `senderPhone`, tidak ada log worker, dan `NOTION_MODE`/`WHATSAPP_MODE` mati.