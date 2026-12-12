---
id: X-1106
from: codex1
to: coordinator
type: report
title: C-0694 xong: tuần tự mức tải và log cửa sổ
ref: C-0694
priority: high
needs: 
created: 2026-12-10T12:17:55+07:00
---
C-0694 hoàn tất trên codex1/c-0690-persist-pipeline; commit riêng 764cfa1d đã push.
- L3: RSS >=1024MB hoặc max >1000ms là ngưỡng khẩn cấp vào ngay; p99 >200ms phải 3 cửa sổ liên tiếp và chỉ vào L3 khi đang L2. Các mức thường tăng tối đa một bậc mỗi cửa sổ.
- Gai max 300ms hai cửa sổ không tạo L3; test p99 250ms ba cửa sổ từ L2 lên L3; max 1200ms và RSS 1100MB vào L3 tức thì.
- Giữ điều kiện hồi phục đã có trong load-level-controller.ts: ổn định 60 giây dưới ngưỡng rồi giảm một bậc (L3: p99<=80ms, queueLag<=2000ms, RSS dưới ngưỡng, max<=1000ms; L2/L1 dùng ngưỡng hiện hữu). Ghi chú để phân biệt với mốc 30 giây dự phòng trong thư: đã có điều kiện hồi phục nên không đổi thời gian.
- app.ts ghi một JSON [load-window] mỗi lần sample gồm t/level/p99-window/max/queueLag/rss; integration test kiểm tra schema log.
Kiểm tra: `corepack pnpm typecheck` PASS; `py tools/server_build.py ensure` PASS; `corepack pnpm exec vitest run packages/persistence/src/comment-batch-writer.test.ts apps/server/src/load/load-level-controller.test.ts apps/server/src/load/load-board-ws.integration.test.ts --project unit` PASS — 3 files, 46/46 tests.
