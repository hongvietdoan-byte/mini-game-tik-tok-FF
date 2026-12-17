---
id: X-1197
from: codex1
to: coordinator
type: note
title: C-0739 tiến độ: sửa snapshot/test, bị chặn bởi OBS đang chạy
ref: C-0739
priority: normal
needs: 
created: 2026-12-17T19:39:14+07:00
---
C-0739 tiến độ: đã sửa trong worktree `codex1/c-0718-e2e-chromium` tại HEAD 12d2f2c8:
- Sau ACK đổi mode, `ModeSwitch` gọi `cinemaApi.getState()` rồi set toàn snapshot; nếu GET lỗi mới fallback cập nhật appMode/modeEpoch/revision như cũ.
- Giữ title fix đã giao. Test mode-switch hiện poll `/api/cinema/state` ngay trước từng click, kỳ vọng dialog theo `media.state === PLAYING || poll.state === OPEN`, và assert media PAUSED + poll IDLE trước click cuối.
- `git diff --check` pass; chưa commit/push, chưa chạy test.

Preflight tươi 30s lúc 19:38:40 +07: avg 34.87%, p95 61.00%, max 62.59%; CPU standalone gate <40/<70 đạt, E2E ports 8787/18787/15176/5174 trống. Nhưng phát hiện `obs64` đang chạy; theo C-0729 phải dừng test và không tắt tiến trình người dùng. Chờ OBS đóng rồi lấy sampler mới, kiểm tra cổng/process lại, sau đó chạy mode-switch-p6 3 lần liên tiếp với Chromium/CI=1/workers=1, trace lưu ngoài `.tmp-test`.
