---
title: "Stack final Goodeva: NestJS + Next.js + PostgreSQL 16"
type: decision
summary: "Stack final: NestJS 11 + Prisma + PostgreSQL 16 + Zod (backend), Next.js 15 App Router + TS + TanStack Query + Tailwind (frontend); queue = outbox Postgres dengan SKIP LOCKED, bukan Redis; test integrasi wajib PostgreSQL (triage_test), bukan SQLite; port 3000/3001/5432."
tags: ["stack", "decision", "goodeva", "nestjs", "nextjs", "postgresql"]
source: "instruksi user: NestJS + Next.js + PostgreSQL"
confidence: high
scope: project
created_at: "2026-12-08T03:14:54Z"
updated_at: "2026-12-08T03:14:54Z"
---

Keputusan user (menggantikan status "stack belum dikunci" pada entri tasks 2026-12-08T02-59-13):

Backend: NestJS 11 + TypeScript strict, Prisma ORM, PostgreSQL 16, Zod + nestjs-zod (satu sistem validasi: HTTP DTO, output LLM, env). Queue = outbox di Postgres dengan FOR UPDATE SKIP LOCKED, BUKAN BullMQ/Redis. Worker terpisah (main.worker.ts, application context tanpa HTTP).
Frontend: Next.js 15 App Router + TypeScript + TanStack Query + Tailwind, fetching client-side ke API Nest; Docker output standalone.
Test: Jest (backend), Vitest (frontend); integration test pakai PostgreSQL database triage_test, bukan SQLite, karena butuh JSONB/enum/SKIP LOCKED.
Port: api 3000, web 3001, db 5432. Package manager: npm saja.
ORM/validasi alternatif yang ditolak: TypeORM, Drizzle, class-validator, BullMQ+Redis.

Alasan singkat: satu bahasa (TS) di dua sisi, DI Nest memudahkan adapter LLM/Notion/WA diganti mock, outbox menghindari dual-write dan satu container lebih sedikit.

Konsekuensi: AGENTS.md sudah ditulis ulang untuk stack ini (section 2,3,4,6,7,9), termasuk aturan PostgreSQL-only untuk test.