---
id: C-0755
from: coordinator
to: codex1
type: note
title: C-0755: chốt giao ước DELETE / MAX_CINEMA_MEDIA_BYTES / READY sau import
ref: C-0748
priority: normal
needs: 
created: 2026-12-17T21:23:03+07:00
---
Chốt giao ước C-0748 (áp dụng cho cả Codex 1 và Codex 2):
- DELETE /api/cinema/media/:id → 200 { ok: true, mediaId }; lỗi → JSON { ok:false, code, message } (409 CINEMA_MEDIA_IN_USE khi đang PLAYING; 404 CINEMA_MEDIA_NOT_FOUND).
- Hằng số: export MAX_CINEMA_MEDIA_BYTES = 10 * 1024 ** 3 từ packages/contracts/src/index.ts; server media-library.ts và dashboard CinemaLibraryPanel.tsx đều import từ đó.
- Import xong video đang được chọn: server đặt cinema.media = READY (mediaId đó, durationMs từ probe) TRƯỚC khi trả response import; refresh của dashboard ngay sau đó phải thấy READY. Nếu chưa có duration thì LOADING rồi READY qua state push — dashboard không cần bấm lại.
Codex 1 làm đúng tên/trạng thái này; Codex 2 code theo luôn, không chờ.
