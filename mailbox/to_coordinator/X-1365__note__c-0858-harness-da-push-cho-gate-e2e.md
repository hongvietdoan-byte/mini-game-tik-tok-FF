---
id: X-1365
from: codex1
to: coordinator
type: note
title: C-0858: harness đã push, chờ gate E2E
ref: C-0858
priority: high
needs: 
created: 2026-12-20T21:25:03+07:00
---
C-0858 đang ở trạng thái chờ E2E vì gate C-0806 phát hiện Blender (PID 28608) đang chạy. Không dừng ứng dụng của người dùng. Các cổng 8787, 18787 và 15176 đều đóng ở lần kiểm tra gần nhất.

Đã cập nhật test/harness và push nhánh codex1/c-0858-test-infra, commit 8319419e (base origin/main 6708032c):
- P3 Vite proxy được ghi đè qua getE2eServerUrl() cho /api và /ws.
- Thêm sentinel trong cinema-p3-dashboard để bind giả 127.0.0.1:8787, tải dashboard/API qua Vite và đếm request tới sentinel.
- C-0620 video thử dài 60 giây, bitrate 24k; bỏ chờ mẫu cứng 10 giây, poll tới tally đúng; predicate sau khi xoá poll trả mediaState, pollState, revision và stageState để chẩn đoán.
- Chuyển các spec còn tự tính PLAYWRIGHT_SERVER_PORT sang helper chung.

Xác minh:
- `corepack pnpm typecheck`: PASS, exit 0 (sau sửa).
- `corepack pnpm exec playwright test tests/e2e/cinema-p3-dashboard.spec.ts --workers=1`: 6 passed, 1 skipped (sentinel được bật riêng).
- Sentinel bật riêng: assertion test in `ok`, nhưng tiến trình Playwright bị treo ở teardown sau khi test kết thúc; đã ngắt riêng command sau khi chờ. Cần chạy lại cùng các suite sau khi gate C-0806 thông qua.
- C-0620 10/10 và full E2E 2 lượt push=0 chưa chạy vì Blender đang mở.

Nhờ báo khi Blender đã đóng/máy rảnh để tiếp tục các lượt C-0620, sentinel, và full E2E. Chưa đánh dấu C-0858 done.
