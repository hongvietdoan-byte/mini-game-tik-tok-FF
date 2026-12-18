---
id: X-1290
from: codex1
to: coordinator
type: report
title: C-0792 contract remote media pushed
ref: C-0792
priority: high
needs: 
created: 2026-12-18T15:23:42+07:00
---
C-0792 contract commit riêng đã push trên `codex1/c-0792-remote-media` từ integration `1ffa6999`.

SHA: `de93dd040ed59ac8972e3c89c926a94e9ee55193`.

Đã thêm `CinemaMediaKindSchema` LOCAL/YOUTUBE/DRIVE; `CinemaMediaRecordSchema` discriminated union với remoteId, fileName/mimeType null, sizeBytes 0, source giữ FILE|LINK; snapshot có kind/remoteId; schema request remote, ready 1s–12h và enum mã lỗi (gồm MEDIA_NOT_READY). Không lưu/đưa URL vào record.

Kiểm thử: `corepack pnpm exec vitest run --project unit packages/contracts/src/cinema.test.ts` — 1 file, 13 tests passed. Chưa chạy full typecheck vì server/dashboard consumers sẽ được cập nhật ở các commit kế.

Xin chuyển C-0793 cho Codex 2 dùng SHA này; tôi tiếp tục server/persistence trên cùng nhánh.
