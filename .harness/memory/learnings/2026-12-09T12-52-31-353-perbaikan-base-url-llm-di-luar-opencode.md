---
title: "Perbaikan base URL LLM di luar OpenCode"
type: learning
summary: "LLM base URL non-OpenCode diperkuat: normalizeLlmBaseUrl memangkas slash/suffix, query string ditolak di Zod, dan README dikoreksi (provider/base URL invalid gagal boot, bukan fallback mock); 136 test lulus."
tags: ["ai-usage", "ai-bug", "backend"]
source: "dsh"
confidence: high
scope: project
created_at: "2026-12-09T12:52:31Z"
updated_at: "2026-12-09T12:52:31Z"
---

Symptom: `LLM_BASE_URL` di luar OpenCode dianggap belum stabil — beberapa bentuk URL gagal atau salah klaim di README.

Akar masalah:
1. `ChatCompletionsClient` hanya memangkas satu slash lalu menempel `/chat/completions`, jadi base `…/v1//` → `//chat/completions`, dan base yang sudah berisi `/chat/completions` menjadi dobel.
2. Query string (`?api-version=`) diterima skema, tetapi path disisipkan setelah query → URL rusak.
3. README menyatakan `LLM_PROVIDER` tak dikenal dan `LLM_BASE_URL` tidak valid "kembali ke mock, bukan gagal boot"; kenyataannya `envSchema` menolak keduanya saat boot (`Invalid environment`). Yang fallback ke mock hanya key/model kosong.

Perbaikan (test-backed): `normalizeLlmBaseUrl()` memangkas semua slash dan menghapus suffix `/chat/completions`; query/fragment ditolak (skema Zod kini juga menolak dengan path `LLM_BASE_URL`); README menjelaskan kontrak base URL + tabel provider + batasan (Azure/native Gemini/Anthropic tidak didukung, hanya OpenAI-compatible dengan Bearer).

Verifikasi: 136 test backend lulus di container (10 di antaranya spec baru), typecheck + lint 0.

Catatan: `LLM_PROVIDER` adalah enum, jadi endpoint self-hosted harus dipilih sebagai `openai`/`openrouter` lalu `LLM_BASE_URL` diisi manual.