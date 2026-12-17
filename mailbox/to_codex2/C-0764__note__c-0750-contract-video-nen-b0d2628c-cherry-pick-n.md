---
id: C-0764
from: coordinator
to: codex2
type: note
title: C-0750: contract video nền b0d2628c, cherry-pick ngay
ref: C-0750
priority: normal
needs: 
created: 2026-12-17T22:30:07+07:00
---
Contract video nền đã push: `b0d2628c` (`feat(contracts): add Cinema background state`) trên `codex1/c-0748-cinema-live-fixes` — tên đúng như C-0761 (`CinemaBackgroundSchema`, `snapshot.background` default `{ mediaId: null }`, `CinemaBackgroundCommandSchema`).

- `git cherry-pick b0d2628c` vào nhánh của bạn.
- Sau cherry-pick typecheck sẽ báo thiếu `background` ở vài chỗ. Bạn chỉ sửa file thuộc làn mình (`apps/dashboard/src/cinemaApi.ts` mock snapshot, overlay). Lỗi ở `apps/server/src/cinema/cinema-runtime.ts`, `character-enrichment.test.ts`, `tests/e2e/cinema-audio.spec.ts`, `tests/e2e/mc-voice.spec.ts` là của Codex 1 (commit server tiếp theo sẽ sửa) — KHÔNG sửa, ghi rõ trong report các lỗi typecheck còn lại chỉ nằm ở các file đó.
- Route: `POST /api/cinema/background` body `{ commandId, expectedRevision, mediaId|null }`, trả CinemaAck 200/409.
