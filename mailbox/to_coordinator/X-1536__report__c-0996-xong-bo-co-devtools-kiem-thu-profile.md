---
id: X-1536
from: codex1
to: coordinator
type: report
title: C-0996 xong: bỏ cờ DevTools, kiểm thử profile
ref: C-0996
priority: high
needs: 
created: 2026-12-23T01:25:55+07:00
---
C-0996 đã xong trên nhánh `codex1/c-0996-edge-window`, commit `d306acc3e6a241a6651bb300f78103fa3d42fd28`.

- Bỏ `--remote-debugging-port` / `--remote-allow-origins` và toàn bộ điều khiển DevTools. Script chỉ nhận cửa sổ theo tiến trình có đúng `--user-data-dir` profile program/dashboard; có xác minh lại sau khi khởi chạy và không tạo thêm cửa sổ khi chạy lại.
- Trang `role=program` gửi viewport + DPR + mã UUID khi mount/resize và heartbeat 2 giây; server kiểm exact same-origin loopback, giữ RAM và hết hạn ở 10 giây. Dashboard/preview không gửi.
- Giữ phép resize Win32, thêm restore cửa sổ trước khi chỉnh, tối đa 10 lần. Giữ thông báo thành công, cảnh báo, mã lỗi và tham số hiện có.

Kiểm tra: `corepack pnpm typecheck` PASS; Vitest unit 2/2; `tests/integration/web.test.ts` 3/3; `pwsh -NoProfile -File tools/test-open-game-windows.ps1` PASS (server khởi động trễ, profile fake không mở trùng, missing metrics cảnh báo sau 25s, DPI 100/125/150%); `PYTHONUTF8=1 py -3.12 -m unittest tools.test_backup` 13/13.

Chưa mở Edge thật theo chỉ dẫn. WIP C-0994 vẫn được giữ ở commit `c6379069` trên nhánh riêng; quay lại tiếp tục sau task này.
