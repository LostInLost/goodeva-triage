---
title: "Filter Jev: opt-in, fail-open, requeue manual"
type: decision
summary: "Filter Jev opt-in & fail-open: hanya memutuskan perlu-triase/jenis, hasil di filter_results, pesan skip berstatus filtered dan bisa di-requeue manual; routing dan analisis tetap LLM + kode."
tags: ["ai-usage", "ai-decision", "backend", "jev", "filter", "goodeva"]
source: "desain Fase 5"
confidence: high
scope: project
created_at: "2026-12-08T08:15:35Z"
updated_at: "2026-12-08T08:15:35Z"
---

Keputusan filter pra-triase (ADR-012):

- Jev adalah gate, bukan pengganti LLM. Ia hanya menjawab `needs_triage` (noul) dan `message_kind` (choice); kategori/urgensi/summary tetap dari LLM, routing tetap kode.
- Opt-in: `JEV_ENABLED=false` default; jika false, key kosong, atau request gagal (timeout/402/400), jalur fail-open langsung ke LLM. Tidak ada pesan yang hilang karena filter.
- Keputusan disimpan di `filter_results` (decision, kind, confidence, model, raw_response, latency_ms, error) supaya bisa diaudit dan diukur.
- Pesan `skip` berstatus `filtered`, tetap tampil di dashboard. Requeue manual `POST /api/dashboard/incidents/:id/triage` hanya untuk `filtered`/`failed`, mencatat `audit_log`.
- Endpoint Jev: `https://opencode.ai/inference/go/systemone/v1/systemone`, model `jev-1.14`, header `x-opencode-session` (UUID dibuat per instance), timeout default 15s.
- Summary tidak mungkin dari Jev (decision-only); tetap deterministik dari teks/LLM.

Konsekuensi: dua dependency opsional (Jev + LLM) tapi default tetap mock; false negative bisa dikoreksi operator; biaya LLM hanya keluar untuk pesan yang lolos.