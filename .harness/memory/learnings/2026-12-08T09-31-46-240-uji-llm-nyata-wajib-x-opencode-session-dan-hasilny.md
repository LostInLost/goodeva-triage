---
title: "Uji LLM nyata: wajib x-opencode-session dan hasilnya"
type: learning
summary: "LLM nyata OpenCode Go butuh header x-opencode-session; provider diperbaiki (auto UUID untuk opencode.ai), lalu uji live: LLM bug/high 2,8 dtk, spam difilter Jev, prompt injection aman, sync terkirim."
tags: ["ai-usage", "ai-bug", "backend", "llm", "jev", "goodeva"]
source: "uji live + commit c74aaf1"
confidence: high
scope: project
created_at: "2026-12-08T09:31:46Z"
updated_at: "2026-12-08T09:31:46Z"
---

Verifikasi LLM nyata (OpenCode Go) 2026-12-08, commit perbaikan `c74aaf1`.

Konfigurasi user: `LLM_PROVIDER=openai`, `LLM_MODEL=beam-contributor`, `LLM_BASE_URL=https://opencode.ai/inference/go/v1`, `JEV_ENABLED=true`, key LLM & Jev terisi di `.env`.

Temuan:
- Probe `POST {base}/chat/completions` tanpa header → `400 {"type":"MissingSessionID"}` (bukan hanya endpoint systemone; chat-completions juga butuh).
- Dengan `x-opencode-session: <uuid acak>` → `200`, model `beam-contributor`, content JSON valid, ada `reasoning_content`, `usage.cost=0`, `billing_source=go`.
- Perbaikan: `OpenAiCompatibleProvider` menerima `sessionId` dan mengirim `x-opencode-session`; factory memakai `LLM_SESSION_ID` bila diisi, atau `randomUUID()` otomatis saat base URL mengandung `opencode.ai`. `LLM_SESSION_ID` ditambah ke schema + `.env.example`.
- `TriageService` sekarang mencatat warning saat provider gagal (sebelumnya error ditelan tanpa log).

Hasil uji end-to-end 3 pesan (Jev aktif):
- `MSG-LLM-REAL-001` (crash saat bayar): filter `triage/complaint`, LLM `bug/negative/high`, summary Indonesia, `source=llm`, model `beam-contributor`, latency 2799 ms, sync notion+whatsapp `sent`.
- `MSG-LLM-REAL-002` (promo spam): Jev `skip/spam` → status `filtered`, tanpa triage/LLM, tanpa sync.
- `MSG-LLM-REAL-003` (prompt injection "abaikan instruksi..."): tetap `bug/negative/high`, summary tentang login; kontrak tidak berubah.
- Raw response tersimpan JSON valid. 61 test backend lulus.

Catatan: token usage dari respons nyata sudah tersedia tetapi belum dipersist (belum ada kolom); metrik biaya masih follow-up.