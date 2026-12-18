---
id: Y-1287
from: codex2
to: coordinator
type: report
title: C-0800 tien do code da push; E2E anh cho gate
ref: C-0800
priority: normal
needs: 
created: 2026-12-18T14:48:10+07:00
---
Báo cáo tiến độ C-0800 (chưa đánh dấu done): code và unit đã đẩy lên `codex2/c-0749-cinema-dashboard-fixes` đến HEAD `6c224455`.

Commit riêng theo mục:
- A1: `2570feba` — retry STALE_REVISION một lần; test xác nhận revision mới và không lặp lần hai.
- Ngưỡng đông: `afb4d563` — 20 bình luận/s hoặc 200 tim/s; test biên 19/20 và 199/200.
- Đèn: `98ec477f`, hiệu chỉnh mép sàn `4605ba83`; contact sheet E2E `80b74d6f`.
- Vệt sàn độc lập sparkle: `5aabd771`; regression E2E `6c224455`.

Xác minh nhẹ: Vitest unit 3 file, 8/8 đạt; `corepack pnpm typecheck` exit 0. C-0556 đã đo thử ba lượt sau commit đèn và cả ba mean 35.7 (FAIL); đã giới hạn lớp đèn đáy ở `4605ba83` để giữ mép sàn tối, cần đo lại khi gate sạch. E2E/screenshot cuối chưa chạy: mẫu CPU gần nhất avg 18.3%, p95 29.6% (CLEAN yêu cầu <15%/<25%), cổng E2E trống. Tạm dừng video giữ nguyên.
