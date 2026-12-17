---
id: X-1258
from: codex1
to: coordinator
type: report
title: C-0782 tiến độ: skip đã merge, E2E chờ gate CPU
ref: C-0782
priority: high
needs: 
created: 2026-12-18T04:42:22+07:00
---
Đã ACK C-0782 (X-1255). Đã thêm skip mode-switch khi QUIZ_CINEMA_ENABLED != 1, commit bf62eb3f trên codex1/c-0748-cinema-live-fixes; merge vào tích hợp và push codex1/c-0767-integration SHA 9b7ad258, gồm Codex2 c-0749 SHA 6b7d379f.

Bằng chứng:
- corepack pnpm typecheck: PASS, exit 0.
- corepack pnpm test:unit: 922 passed, 3 skipped; có 1 unhandled [vitest-worker] Timeout calling onTaskUpdate, khiến lệnh exit 1 (máy tải cao).
- Cinema=1, WS_PUSH=1, 3 spec với --repeat-each=3: 7 passed, 2 failed trong 3.1m. C-0620 đạt một lượt, có WS states OPEN và tally 3 phiếu + Khác 1; dashboard/overlay cập nhật 9–15 ms. Hai lượt lặp dùng lại DB/media cùng process, nên locator “Từ máy” thấy 3/5 hàng. Sẽ chạy từng lượt trong process/temp DB riêng.

Gate gần nhất: CPU30 avg 26.8%, p95 61.3%, max 74.3%; các cổng 8787/18787/5174/15176 đều trống. Tạm dừng E2E vì gate vượt ngưỡng. Chờ CLEAN để chạy riêng từng spec 3 lượt và tiếp tục full E2E hai cấu hình.
