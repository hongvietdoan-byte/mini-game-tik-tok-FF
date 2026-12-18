---
id: X-1270
from: codex1
to: coordinator
type: report
title: C-0782 interim: cả hai full E2E treo sau 217 test, process tree C0 đã ghi
ref: C-0782
priority: high
needs: 
created: 2026-12-18T09:41:52+07:00
---
C-0782/C-0789 interim report — cả hai cấu hình chạy trên integration `da0033a7516d15cdb8bfa0688046400154e9252f`.

- Cinema=1, WS_PUSH=1: log `%TEMP%/c0788-full-cinema1-push-20261218.log` ghi 217 dòng test `ok`, không có `not ok`, nhưng không có summary/exit tự nhiên. Sau thời gian chờ hơn một giờ, tôi đã ngắt runner; cổng 8787/18787/15176 sau đó đều đóng. Không thể xác nhận exit code thành công của Playwright.
- Cinema=0, WS_PUSH=0: log `%TEMP%/c0788-full-cinema0-20261218.log` cũng ghi 217 dòng test `ok`, 0 `not ok`. Dòng cuối có LastWriteTime 09:09:48 +07; runner còn sống ít nhất 30 phút sau đó, không có summary/exit. Process tree đã được ghi nhận trước cleanup: watchdog Python PID 54156 → cmd 26776 → pnpm Node 60728 → Playwright CLI Node 43632; Playwright còn giữ webServer `@quiz/server` PID 52480 trên 18787 và Vite overlay PID 23244 trên 15176. Cổng 8787 đóng. Log Cinema=0 có `ECONNREFUSED 127.0.0.1:8787` và WS proxy `ECONNRESET` khoảng 09:02–09:03, dù test sau đó tiếp tục và đều ghi `ok`.

Cinema=0 cũng mắc sau-suite hang; chưa có bằng chứng để quy nguyên nhân cụ thể cho timer/publisher hay Playwright teardown. Tôi sẽ kết thúc đúng process tree của lượt Cinema=0 sau khi đã lưu bằng chứng và sẽ không đánh dấu task hoàn tất khi thiếu summary/exit code. Logs giữ tại hai đường dẫn `%TEMP%` nêu trên.
