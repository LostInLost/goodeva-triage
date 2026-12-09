---
title: "Bug: import cn dari shadcn CLI tidak valid"
type: learning
summary: "`shadcn add badge` menulis import `cn` dari modul \"cn\" sehingga typecheck gagal; fix ke `@/lib/utils`, lalu typecheck/lint/build lulus."
tags: ["ai-usage", "ai-bug", "frontend", "shadcn", "goodeva"]
source: "Fase 0 shadcn setup"
confidence: high
scope: project
created_at: "2026-12-08T04:58:33Z"
updated_at: "2026-12-08T04:58:33Z"
---

Gejala: `badge.tsx` hasil `shadcn add badge` gagal typecheck — `Cannot find module 'cn'`.

Akar masalah: CLI menulis `import { cn } from "cn"` (placeholder registry), tidak diterjemahkan ke alias `@/lib/utils` meskipun `components.json` sudah punya `aliases.utils`.

Perbaikan manual: ganti import ke `@/lib/utils`. Verifikasi: typecheck + lint + Next build lulus.

Catatan: registry shadcn versi sekarang memakai dependency `radix-ui` (bukan `@radix-ui/react-slot`) dan menambahkannya otomatis ke package.json. Selalu baca file hasil generate; jangan anggap alias otomatis benar.