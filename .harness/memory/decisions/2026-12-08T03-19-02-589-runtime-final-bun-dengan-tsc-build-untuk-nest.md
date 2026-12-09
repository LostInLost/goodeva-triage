---
title: "Runtime final: Bun (dengan tsc build untuk Nest)"
type: decision
summary: "Runtime Bun: api/worker dibangun `tsc` lalu `bun dist/main.js` (bukan `bun build`, yang tidak emit decorator metadata); dev `bun --watch`; test backend `bun test`, tanpa Jest/nock; Next.js jalan di Bun dengan fallback Node khusus container web; `emitDecoratorMetadata` wajib ditulis langsung di tsconfig backend."
tags: ["stack", "decision", "goodeva", "bun", "nestjs"]
source: "instruksi user: runtime pakai bun"
confidence: high
scope: project
created_at: "2026-12-08T03:19:02Z"
updated_at: "2026-12-08T03:19:02Z"
---

Keputusan user: runtime Bun. Menggantikan bagian package-manager/runtime pada entri "Stack final Goodeva" dan "ORM final".

Konfigurasi yang dipakai:
- Package manager: bun (bun install --frozen-lockfile, bun run, bunx). Tanpa npm/pnpm/yarn.
- api + worker: Bun. Dev `bun --watch src/main.ts` (Bun emit decorator metadata saat runtime); prod `tsc` lalu `bun dist/main.js`. JANGAN `bun build` untuk Nest — bundler belum emit decorator metadata (oven-sh/bun#6088).
- tsconfig backend wajib mendeklarasikan experimentalDecorators + emitDecoratorMetadata langsung (bukan warisan extends) — oven-sh/bun#6326.
- Test backend: `bun test` (bukan Jest). Tanpa nock; adapter menerima HTTP client yang di-inject.
- Frontend: Next.js dijalankan dengan Bun (`bun run build`, `bun .next/standalone/server.js`); fallback terdokumentasi ke Node hanya untuk container web bila Next gagal.
- Migrasi: `src/database/migrate.ts` memakai migrator drizzle-orm, dijalankan entrypoint; drizzle-kit hanya dev.
- Bun tidak type-check: `bun run typecheck` (tsc --noEmit) wajib.

Catatan lingkungan: di mesin Windows ini `bun run` pernah EPERM untuk Vitest/tsup (AV/EDR), sedangkan node/container Linux berhasil. Verifikasi berat di Docker, jangan kejar izin file.

Konsekuensi: AGENTS.md ditulis ulang (section 2,3,4,6,7,9).