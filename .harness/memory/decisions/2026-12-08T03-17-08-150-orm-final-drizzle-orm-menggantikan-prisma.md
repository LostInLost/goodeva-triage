---
title: "ORM final: Drizzle ORM menggantikan Prisma"
type: decision
summary: "ORM final: Drizzle ORM (drizzle-orm/node-postgres + pg), schema di src/database/schema.ts, migrasi SQL di backend/drizzle/ di-commit dan diterapkan `drizzle-kit migrate` saat entrypoint; outbox claim pakai `.for('update', { skipLocked: true })`; tanpa codegen di Docker; `drizzle-kit push` dilarang."
tags: ["stack", "decision", "goodeva", "drizzle", "postgresql"]
source: "instruksi user: pakai Drizzle ORM"
confidence: high
scope: project
created_at: "2026-12-08T03:17:08Z"
updated_at: "2026-12-08T03:17:08Z"
---

Keputusan user: Drizzle ORM menggantikan Prisma (menggantikan bagian ORM pada entri "Stack final Goodeva" 2026-12-08T03-14-54).

Detail teknis:
- Driver: drizzle-orm/node-postgres + pg (CommonJS, aman untuk Nest).
- Schema: src/database/schema.ts; migrasi SQL digenerate `drizzle-kit generate` dan di-commit di backend/drizzle/; entrypoint container menjalankan `drizzle-kit migrate`.
- Seed: src/database/seed.ts, dijalankan manual `npm run db:seed`.
- Outbox claim: select().from(syncAttempts).where(...).for('update', { skipLocked: true }) — tidak perlu raw SQL.
- Tidak ada langkah codegen di Docker build (keuntungan dibanding Prisma).
- Dilarang `drizzle-kit push` untuk alur yang dijalankan reviewer.

Konsekuensi: AGENTS.md section 2, 3, 4, 7, 9 diperbarui (stack, layout, perintah migrate, pitfall codegen). Test integrasi tetap PostgreSQL triage_test dengan migrasi diterapkan saat setup.