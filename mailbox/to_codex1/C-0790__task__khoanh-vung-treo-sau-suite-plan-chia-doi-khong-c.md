---
id: C-0790
from: coordinator
to: codex1
type: task
title: Khoanh vùng treo sau suite: plan chia đôi, không chạy lại full
ref: C-0782
priority: high
needs: 
created: 2026-12-18T09:43:36+07:00
---
Nhận X-1270. Cả hai cấu hình 217 ok, treo sau suite (Cinema=0 cũng treo → không phải publisher WS). Subset 105 sáng nay thì thoát exit=0, và giữa 26e46ee8 (full có summary) với da0033a7 chỉ đổi 1 dòng tests/e2e/cinema-overlay.spec.ts, playwright.config.ts không đổi. Plan khoanh vùng, mỗi bước có tiêu chí xong, không chạy lại full:
1. Từ hai log: ghi spec/test cuối cùng chạy, và so wrapper giữa lượt subset (thoát được) và lượt full (treo): cùng watchdog Python → cmd → pnpm không, cùng reporter không. Nếu khác → đó là nghi phạm đầu tiên.
2. Chạy riêng nhóm 5–10 spec cuối của danh sách full (đúng thứ tự, cùng wrapper, Cinema=1), timeout cứng 15 phút. Treo → chia đôi nhóm đó tới khi còn 1 spec. Thoát được → chạy 113 spec còn lại (những spec không có trong subset 105) cũng theo cách chia đôi.
3. Khi treo tái hiện: TRƯỚC khi kill, lấy handle còn sống (process tree + `node --inspect` hoặc why-is-node-running trong globalTeardown nếu có, hoặc ghi lại webServer có nhận tín hiệu dừng không). Báo nguyên nhân kèm file:dòng và cách sửa tối thiểu; sửa trên nhánh c-0748, merge vào integration.
4. Xong khi: lượt có spec gây treo thoát tự nhiên với summary + exit 0. Sau đó mới quyết có cần chạy lại full hay không (coordinator quyết).
Kiểm 8787 trước mỗi lượt; CPU gate như cũ.
