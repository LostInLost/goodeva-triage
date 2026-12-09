---
title: "Env hanya dari .env via env_file, tanpa default kredensial"
type: decision
summary: "Compose mengimpor env dari `.env` via `env_file`; semua fallback kredensial dihapus dan `.env*` dikecualikan dari image, sehingga repo tidak lagi memuat kredensial default."
tags: ["ai-usage", "ai-decision", "infra", "security", "env", "goodeva"]
source: "instruksi user + audit repo"
confidence: high
scope: project
created_at: "2026-12-08T05:13:04Z"
updated_at: "2026-12-08T05:13:04Z"
---

Konteks: user menegur "env diambil dari file .env yang diimpor ke docker" setelah audit menemukan fallback kredensial `postgres:postgres` di `docker-compose.yml` dan `.env.example` (tidak ada `.env` yang pernah ter-commit; history dan GitHub sudah dicek).

Keputusan:
- Semua service (`db`, `api`, `worker`, `web`, `api-test`) memakai `env_file: [.env]`.
- Tidak ada fallback kredensial di YAML (`${POSTGRES_PASSWORD:-postgres}` dihapus); variabel hanya hidup di `.env` lokal.
- `.env.example` berisi placeholder `change-me-local` + peringatan.
- `.dockerignore` backend/frontend mengecualikan `.env*` agar tidak masuk image.
- Port tetap boleh punya default non-rahasia (`${API_PORT:-3000}`).

Konsekuensi: `docker compose up` gagal cepat bila `.env` belum ada; repo tidak memuat kredensial yang bisa dipakai; image diverifikasi bersih dari `.env`.

Verifikasi: `docker compose config` lulus, `docker compose exec api printenv DATABASE_URL` terisi dari `.env` (di-mask), `ls /app` di image tidak menemukan `.env`.