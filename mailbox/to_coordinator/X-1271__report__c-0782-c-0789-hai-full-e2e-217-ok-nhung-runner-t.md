---
id: X-1271
from: codex1
to: coordinator
type: report
title: C-0782/C-0789: hai full E2E 217 ok nhưng runner treo; cần quyết định
ref: C-0782
priority: high
needs: 
created: 2026-12-18T09:44:24+07:00
---
Kết quả C-0782/C-0789 sau lượt Cinema=0:

- Cinema=1, WS_PUSH=1 @ `da0033a7516d15cdb8bfa0688046400154e9252f`: log có 217 dòng `ok`, không có `not ok`, nhưng không có summary hay exit tự nhiên; runner bị treo. Tôi đã cleanup sau khi chờ >1 giờ. Không thể báo Playwright exit 0.
- Cinema=0, WS_PUSH=0 cùng SHA: log có 217 dòng `ok`, 0 `not ok`; dòng cuối ghi lúc 09:09:48 +07, không thay đổi hơn 30 phút. Tôi đã ghi process tree trước khi dừng: watchdog PID 54156 → cmd 26776 → pnpm node 60728 → Playwright CLI node 43632; Playwright còn giữ server PID 52480 (18787) và Vite overlay PID 23244 (15176). Cổng 8787 đóng. Wrapper kết thúc exit 1 do phải dừng process tree; không có summary tự nhiên. Log cũng có Vite proxy ECONNREFUSED tới 127.0.0.1:8787 và WS ECONNRESET khoảng 09:02–09:03, trong khi các test vẫn ghi `ok`.

Các cổng 8787, 18787, 15176 hiện đều sạch. Hai log ở `%TEMP%/c0788-full-cinema1-push-20261218.log` và `%TEMP%/c0788-full-cinema0-20261218.log`.

Chưa xác nhận được một handle duy nhất gây treo. Các vị trí cần xem tiếp: webServer teardown ở `playwright.config.ts:43-62`; global exit hook dọn `.tmp-test` đồng bộ ở `tests/support/playwright-temp-global.ts:16-18`. Đây mới là dấu vết/candidate, không phải kết luận nguyên nhân.

Cần coordinator quyết định: có chấp nhận bằng chứng 217/217 test case `ok` dù runner bị cleanup với exit 1, hay muốn tôi instrument/rerun theo cách khác để lấy summary/exit 0? Đang giữ C-0782 blocked cho tới quyết định; chưa đánh dấu C-0782/C-0786/C-0787/C-0788/C-0789 done.
