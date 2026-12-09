---
title: "OpenCode Go: cara memanggil Jev (systemone) yang benar"
type: learning
summary: "OpenCode Go: Jev (jev-1.14) bisa dipanggil via endpoint systemone dengan header x-opencode-session; model id harus jev-1.14 (jev-1.14.0 ditolak); boolean dikirim sebagai type \"noul\"; jalur Zen 402 kalau saldo kosong."
tags: ["opencode", "jev", "typesafe", "api", "external-service", "decision-model"]
source: "dsh"
confidence: high
scope: project
created_at: "2026-12-08T05:35:43Z"
updated_at: "2026-12-08T05:35:43Z"
---

Catatan: fakta ini tentang layanan eksternal (OpenCode), bukan kode repo ini,
tetapi disimpan project-scope karena store global ada di luar workspace.
Diverifikasi live 2026-12-08 dengan key Go milik user.

Endpoint Jev di paket Go (bukan chat completions):
`POST https://opencode.ai/inference/go/systemone/v1/systemone`

Syarat yang tidak jelas dari dokumentasi:
- Header `x-opencode-session: <uuid>` WAJIB. Tanpa itu semua endpoint inference
  membalas 400 `MissingSessionID` (termasuk chat/completions).
- Model id wire adalah `jev-1.14`. `jev-1.14.0` (id ala SDK) dibalas 400
  `Model jev-1.14.0 isn't included in OpenCode Go`.
- Katalog: `https://opencode.ai/zen/go/v1/models` (Go) dan `/zen/v1/models` (Zen).
  Model decision Go: `jev-1.14`, `gemini-decision-1`, `gpt-6-luna-decision`.
  `jev-1.13` hanya ada di Zen.

Skema body: `{model, state, questions:{id:{type, instructions, criteria}}}`.
- `choice`: criteria = objek {label: deskripsi}
- `score`: criteria = array level berurutan
- boolean: type `noul` di wire, criteria `{true,false}`; wajib criteria ATAU
  instructions, kalau tidak 400 "Noul question must have criteria or instructions"
- `box`: bounding box gambar (butuh header TypeSafe-Danger-Zone-Images)

Respons: `{model, answers:{id:{...}}, usage{opencode{billing_source:"go"}}}`.
Boolean kembali sebagai `noul` = P(true).

Billing: key yang hanya punya langganan Go kena 402 di jalur Zen
("Your balance is empty") — Go dan Zen satu key, beda sumber dana.

Model chat Go juga jalan (deepseek-v4.1-flash, glm-5.3). Semuanya reasoning
model: `max_tokens` kecil membuat `content` kosong karena token habis di
`reasoning_content`.

Skrip & README yang bisa dijalankan ulang:
`.harness/tmp/opencode-go-probe/` (git-ignored, aman untuk eksperimen).
