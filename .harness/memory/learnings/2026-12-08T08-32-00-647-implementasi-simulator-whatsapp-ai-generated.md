---
title: "Implementasi simulator WhatsApp (AI-generated)"
type: learning
summary: "Simulator WhatsApp AI-generated: form dengan shuffle nama/nomor, preset, pratinjau, POST webhook, invalidate dashboard; test payload E.164/UUID dan verifikasi live 202→triaged."
tags: ["ai-usage", "ai-generated", "frontend", "simulator", "goodeva"]
source: "implementasi + verifikasi"
confidence: high
scope: project
created_at: "2026-12-08T08:32:00Z"
updated_at: "2026-12-08T08:32:00Z"
---

Simulator WhatsApp (AI-generated, commit `db33d9f`):

- `features/simulator/simulator-form.tsx`: single surface (header + form kiri + pratinjau kanan), field nama & nomor E.164 dengan tombol shuffle (`aria-label`), textarea pesan, preset (bug/tagihan/fitur/spam/sapaan), tombol kirim, status `aria-live`.
- `features/simulator/simulator.data.ts`: `randomName`, `randomPhone` (`+628` + 9 digit), `isValidPhone` (E.164), `buildSimulatedMessage` (UUID, trim, `toISOString`), 5 preset.
- `use-simulator.ts`: `useMutation(sendIncomingMessage)` + invalidate `['dashboard']`.
- `lib/api/ingestion.ts`: `sendIncomingMessage` lewat `sendJson` (POST + JSON).
- Sukses 202: feedback "Diterima (202)", pesan dikosongkan, nama/nomor diacak. Error `ApiError` 422 vs lain dipetakan ke pesan manusia.
- Inisial field sengaja konstanta (`Budi Santoso`, `+6281234567890`) agar tidak hydration mismatch; pengacakan hanya lewat aksi/effect.
- Test: `simulator.data.test.ts` — 20 nomor valid E.164, nama non-kosong, payload UUID/timestamp Z/trim, preset >= 4.

Verifikasi: typecheck/lint/Vitest (9 test) lulus, build web sukses, Playwright isi preset → acak nama/nomor → kirim → feedback 202; DB menunjukkan `Rina Nugroho`/`+628043287004` status `triaged` (bug/critical); detector impeccable `[]`.