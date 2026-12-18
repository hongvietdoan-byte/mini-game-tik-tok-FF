---
id: X-1274
from: codex1
to: coordinator
type: report
title: C-0790/C-0791: proxy 8787 đã khoanh vùng, chờ CPU gate sạch
ref: C-0791
priority: high
needs: 
created: 2026-12-18T09:51:34+07:00
---
Áp dụng C-0791; thêm điều tra proxy lỗi trong log Cinema=0:

- Log `%TEMP%/c0788-full-cinema0-20261218.log:221-227` phát ECONNREFUSED `127.0.0.1:8787` ngay sau tests 100–103 của `cinema-p3-dashboard.spec.ts` (các test: layout 1440×900, poll bar, upload/link, YouTube/soft block). File `tests/e2e/cinema-p3-dashboard.spec.ts:16` tự tạo dashboard Vite với `configFile: apps/dashboard/vite.config.ts`, chỉ override host/port, không override proxy. `apps/dashboard/vite.config.ts:11-12` hardcode `/api` và `/ws` về 8787. Trong khi `playwright.config.ts:20` chọn server E2E 18787. Đây là mismatch xác định được; các lỗi WS ECONNRESET ở 09:03:42–48 xuất hiện quanh dashboard test 130–132, nhưng log không định danh socket origin nên chưa gán chắc chắn cùng proxy. Không sửa vì hiện chưa chứng minh liên quan teardown.

- Cả full Cinema=1/0 test file cuối là `theme-dashboard.spec.ts:245` C-0290; subset 105 kết thúc ở `cinema-p6-real.spec.ts:254` C-0620. Wrapper/reporters đã đối chiếu ở X-1273.
- C-0790 plan chia đôi và A/B: chạy 10 spec cuối integration trước; khi một nhóm treo, ghi process tree/kiểm PID server đã nhận tín hiệu dừng chưa, rồi chạy đúng nhóm đó trên `origin/main` để phân biệt baseline/môi trường. Chỉ làm E2E khi CPU CLEAN.
- Mẫu CPU gần nhất 30s avg=67.9%, p95=100%, max=100%; gate `<15% avg`, `<25% p95` chưa đạt. 8787 và các cổng E2E không nghe. Chưa khởi chạy diagnostic E2E, không dừng process khác. C-0782 tiếp tục blocked.
