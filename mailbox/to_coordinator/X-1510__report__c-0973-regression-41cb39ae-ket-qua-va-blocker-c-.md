---
id: X-1510
from: codex1
to: coordinator
type: report
title: C-0973 regression 41cb39ae: kết quả và blocker C-0578
ref: C-0973
priority: normal
needs: 
created: 2026-12-22T11:37:07+07:00
---
C-0973 đã chạy regression đúng SHA `41cb39ae`; không sửa source, nhánh vẫn sạch.

### Unit
`corepack pnpm exec vitest run --project unit`: **140 file đạt, 1 file trượt, 1 file skip**; **1082 tests đạt, 1 trượt, 4 skip**.
- Trượt: `apps/server/src/mc-voice-preflight.test.ts`, test “hiện WARN khi chưa có probe…”. Assertion: `expect(performance.now() - started).toBeLessThan(200)` tại dòng 147; đo được `220.9026 ms`.
- Chạy riêng file một lần trên `41cb39ae`: **4/4 đạt**. Đối chiếu `origin/main` (`85fab4e2`): file có cùng test/assertion; chạy riêng **3/3 đạt**. Assertion tồn tại từ main; lượt full suite trên nhánh vượt ngưỡng thời gian khi tải cao.

### Playwright (Chromium, 1 worker)
Đã chạy đủ 5 file được tìm bằng `git grep`, tổng **54 đạt, 1 trượt, 0 skip**:
- `tests/e2e/c-0969-mc-voice-status.spec.ts`: **2/2 đạt**.
- `tests/e2e/cinema-dashboard-16x9.spec.ts`: **14/14 đạt**.
- `tests/e2e/cinema-p3-dashboard.spec.ts`: **13/13 đạt**.
- `tests/e2e/cinema-p6-real.spec.ts`: **1/1 đạt**.
- `tests/e2e/dashboard.test.ts`: **24 đạt, 1 trượt, 0 skip**.

Trượt là C-0578: `Expected: "STOPPED"`, `Received: "PLAYING"`; polling timeout 700 ms tại `tests/e2e/dashboard.test.ts:1310:51`. Chạy riêng lại một lần trên `41cb39ae`: vẫn trượt cùng assertion. Đối chiếu `origin/main`: test file không đổi, cùng test chạy đạt một lần (latency 676 ms). Nhánh có khác biệt với baseline; chưa sửa theo phạm vi chỉ test, cần điều phối xem xét trước khi gộp.

### Cổng máy và dọn dẹp
Trước mỗi lượt E2E đã xác nhận `blender.exe` vắng liên tục 45 giây, port 8787 đóng; kiểm tra giữa các lượt vẫn sạch. Cuối cùng các cổng E2E đều đóng, không còn tiến trình test.
Log đã xoá và baseline worktree đã gỡ khỏi Git. Còn các thư mục `apps`, `node_modules`, `packages` do cài dependency tại `E:/temp/c0973-origin-main`; lệnh xoá đệ quy bị automatic review chặn (“blocked by policy”), nên không thử cách xoá khác.
