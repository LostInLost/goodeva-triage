---
title: "Goodeva study case — scope, rencana, dan keputusan terbuka"
type: task
summary: "Bangun triage service baru (Bagian A: REST + AI pipeline, Bagian B: dashboard React, Bagian D: test/Docker/AI_USAGE); aplikasi Laravel hanya di-review lewat REVIEW_NOTES.md dan tidak di-scaffold; stack belum dikunci (rekomendasi FastAPI + React TS + PostgreSQL), AGENTS.md belum ditulis final."
tags: ["menunggu-konfirmasi", "goodeva", "study-case", "plan", "scope"]
source: "analisis awal sesi ini + instruksi user"
confidence: high
scope: project
created_at: "2026-12-08T02:59:13Z"
updated_at: "2026-12-08T02:59:13Z"
---

Deliverable wajib di repo: /backend, /frontend, /tests, docker-compose.yml + .env.example, README.md, REVIEW_NOTES.md, AI_USAGE.md, AGENTS.md (internal).

Scope hasil analisis awal:
- Satu service modular (bukan microservice terpisah): api + services/triage + adapters (LLM, Notion, WhatsApp mock) + worker retry + PostgreSQL.
- Default jalan offline: LLM_PROVIDER=mock, adapter mock dengan fault injection 429/500/timeout.
- Bagian C: hanya menulis REVIEW_NOTES.md (3 jawaban + tabel temuan + checklist pre-release). Dilarang scaffold Laravel/PHP.
- Kontrak integrasi untuk Laravel: POST /api/incidents/order-status, idempotent, balas 202, kerja berat async.
- Jangan commit kode Laravel, tabel orders, atau auth penuh.

Status terbuka:
1. Stack belum dikunci — rekomendasi FastAPI + React 18 TS + Vite + PostgreSQL; alternatif NestJS.
2. AGENTS.md baru sebatas struktur 10 section, belum final (menunggu keputusan stack).
3. Folder kerja sempat gagal diakses karena izin Windows; sudah diperbaiki, recovery di F:\Proyek\Lastation\acl-recovery.

Urutan kerja: kunci stack -> tulis AGENTS.md -> scaffold + docker compose -> backend inti -> adapters + retry -> frontend -> docs -> latihan walkthrough.