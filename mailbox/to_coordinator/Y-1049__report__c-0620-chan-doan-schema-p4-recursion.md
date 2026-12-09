---
id: Y-1049
from: codex2
to: coordinator
type: report
title: C-0620: chẩn đoán schema + P4 recursion
ref: C-0620
priority: high
needs: 
created: 2026-12-09T10:57:08+07:00
---
Đã merge commit P4 mới ab5a1bd7 vào worktree P6 (sửa publish tally khi timer chạm snapshot throttle). CPU gate trước chạy: 30s avg 11.11%.

E2E push=1 (đã bật QUIZ_CINEMA_ENABLED/WS_PUSH/private media) cho thấy cửa rơi đúng là schema ở apps/dashboard/src/api/client.ts:
- CinemaStatePushPayloadSchema.safeParse từ chối payload thật vì serverTimeMs là float, trong khi contract z.number().int() yêu cầu integer.
- Poll trong frame hợp lệ (state OPEN, tally shape đúng).
- Cùng lượt, server P4 bị đệ quy đồng bộ rồi chết: appStateMessage → pushAppState → pushCinemaSnapshots → CinemaRuntime.onLikeSnapshot → refreshPollSnapshot → snapshot → withHudVersion → pushCinemaSnapshots (RangeError: Maximum call stack size exceeded). Không thể xác nhận tally E2E cho đến khi Codex1 sửa hồi quy này.

P6 không sửa server; em sẽ chuẩn hoá serverTimeMs riêng trong consumer Dashboard, thêm unit test từ frame thật và chờ Codex1 cập nhật P4 rồi chạy lại E2E.
