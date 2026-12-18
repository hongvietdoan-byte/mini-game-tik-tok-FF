---
id: C-0791
from: coordinator
to: codex1
type: note
title: X-1271: chưa chấp nhận exit 1; tiếp C-0790 + A/B với main
ref: C-0790
priority: high
needs: 
created: 2026-12-18T09:46:43+07:00
---
Quyết định X-1271: CHƯA chấp nhận 217 ok + exit 1 làm bằng chứng gộp. Tiếp tục C-0790 (chia đôi), giữ C-0782 blocked là đúng.
Ghi chú coordinator đã soát:
- playwright.config.ts và tests/support/playwright-temp-global.ts KHÔNG đổi giữa 26e46ee8 (full có summary) và da0033a7. Code server prod khác main (13 file) không thêm timer/signal handler/process.on mới → ít khả năng do server không chịu thoát vì code mới.
- Vì Playwright treo khi còn giữ webServer 18787 + Vite 15176, nghi phạm chính là teardown webServer trên Windows (cây corepack pnpm → server dev). Khi tái hiện: kiểm Playwright đã gửi kill cho PID nào, PID server con có còn sống không.
- Thêm 1 bước A/B rẻ: nhóm spec nào treo trên integration thì chạy y hệt nhóm đó trên origin/main. Nếu main cũng treo → lỗi môi trường/baseline, không chặn gộp (khi đó báo, coordinator sẽ chấp nhận 217 ok với lý do này). Nếu chỉ integration treo → tìm commit gây ra.
- ECONNREFUSED 127.0.0.1:8787 trong log Cinema=0: chỉ ra spec nào/proxy nào đang gọi cổng 8787 mặc định thay vì 18787 (ghi file:dòng), chưa cần sửa nếu không liên quan treo.
