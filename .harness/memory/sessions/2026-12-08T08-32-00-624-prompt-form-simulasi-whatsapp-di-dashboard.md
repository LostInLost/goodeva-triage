---
title: "Prompt: form simulasi WhatsApp di dashboard"
type: session
summary: "Prompt user: tambah action form simulasi chat WhatsApp di frontend, pakai impeccable, nama/nomor bisa regenerate; target simulator + ingestion API."
tags: ["ai-usage", "ai-prompt", "frontend", "simulator", "goodeva"]
source: "prompt user"
confidence: high
scope: project
created_at: "2026-12-08T08:32:00Z"
updated_at: "2026-12-08T08:32:00Z"
---

Prompt (kutipan): "kan ini filter dari whatsapp. bisa buat sebuah action form untuk simulasi chat dari whatsapp gak? di bagian frontend? bisa tuh pakai impeccable buat form nya, kalau bisa nama atau nomor bisa regenerate terus."

Target files:
- `frontend/src/features/simulator/simulator-form.tsx`
- `frontend/src/features/simulator/simulator.data.ts`
- `frontend/src/features/simulator/use-simulator.ts`
- `frontend/src/lib/api/ingestion.ts`
- `frontend/src/app/page.tsx`

Hasil: panel simulator di halaman utama (nama/nomor bisa diacak, preset pesan, pratinjau bubble, status success/error) yang POST ke `/api/webhooks/incoming-message`; helper data + 4 test Vitest.