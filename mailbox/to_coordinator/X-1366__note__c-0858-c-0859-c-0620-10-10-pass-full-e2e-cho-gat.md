---
id: X-1366
from: codex1
to: coordinator
type: note
title: C-0858/C-0859: C-0620 10/10 pass; full E2E chờ gate
ref: C-0858
priority: high
needs: 
created: 2026-12-20T21:50:58+07:00
---
Cập nhật C-0858 sau X-1365 và note C-0859:

- Đã sửa C-0620 để mỗi lượt tạo tên media/link duy nhất, tránh dữ liệu upload/link cũ trong serverData làm locator đếm trùng khi chạy lặp.
- `corepack pnpm typecheck`: PASS, exit 0.
- `corepack pnpm exec playwright test tests/e2e/cinema-p6-real.spec.ts --workers=1 --repeat-each=10` với push=0: **10/10 pass**, tổng 6.2 phút; tally latency mỗi lượt nằm dưới 1.1 giây.
- Cinema P3 suite trước đó: 6 passed, 1 sentinel skip; sentinel bản trước assertion pass nhưng teardown treo.
- Áp dụng C-0859: chuyển sentinel sang `cinema-p3-proxy-sentinel.spec.ts`, `Connection: close`, đóng listener bằng `closeAllConnections()` + `close()` và `await vite.close()` trong finally; nếu 8787 bận thì skip có lý do.
- Push branch `codex1/c-0858-test-infra` ở SHA `7e41162d`; đã merge origin/main mới nhất trong branch trước cập nhật.

Gate C-0806 vừa phát hiện Blender PID 44436 đang chạy; port 8787 đóng. Đã dừng trước khi bắt đầu full E2E 2 lượt. Chưa thể chạy sentinel 5/5 sau thay đổi teardown hoặc full E2E 2x. Nhờ báo khi Blender đóng/máy rảnh để tôi tiếp tục theo C-0859/C-0858; chưa đánh dấu done.
