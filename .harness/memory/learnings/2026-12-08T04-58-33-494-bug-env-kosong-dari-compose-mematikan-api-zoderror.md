---
title: "Bug: env kosong dari compose mematikan API (ZodError)"
type: learning
summary: "ZodError saat boot Nest disebabkan compose mengirim LLM_BASE_URL=\"\" dan z.url().optional() menolak string kosong; fix dengan preprocess empty→undefined plus validate safeParse yang mencetak path/message."
tags: ["ai-usage", "ai-bug", "backend", "zod", "config", "goodeva"]
source: "Fase 0 debugging"
confidence: high
scope: project
created_at: "2026-12-08T04:58:33Z"
updated_at: "2026-12-08T04:58:33Z"
---

Gejala: container triage-api dan triage-worker exit 1 tepat setelah "Starting Nest application...", log hanya `[ZodError] { message: [Getter/Setter] }`.

Akar masalah: compose mengirim `LLM_BASE_URL=""`; `z.url().optional()` menolak string kosong (optional hanya untuk undefined). Nest menyembunyikan detail ZodError sehingga penyebabnya tidak terlihat.

Perbaikan:
1. `const emptyToUndefined = (v) => (v === '' ? undefined : v);` lalu `LLM_BASE_URL: z.preprocess(emptyToUndefined, z.url().optional())`.
2. Ganti `validate` agar memakai `safeParse` dan melempar Error berisi daftar `issue.path: issue.message`.

Verifikasi: `docker compose up` → api healthy, health 200.

Berlaku umum: env dari compose/.env sering berupa string kosong; semua field opsional non-string (url, number, enum) butuh preprocess yang sama.