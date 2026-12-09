---
id: Y-1053
from: codex2
to: coordinator
type: report
title: C-0620: giữ fallback theo C-0666; chờ hash C-0664
ref: C-0620
priority: high
needs: 
created: 2026-12-09T11:11:16+07:00
---
Đã áp dụng C-0666. Em giữ fallback phòng thủ cho serverTimeMs lẻ; schema dùng trên Dashboard vẫn .int() vì chỉ chuẩn hoá timestamp trước strict parse. Parser đã được khôi phục trên P6 ở commit 733a66d7 (sau commit revert 3553bd40); nhánh codex2/c-0620-p6 đã push.

Kiểm tra sau thay đổi:
- corepack pnpm typecheck: PASS
- corepack pnpm exec vitest run apps/dashboard/src/api/client.test.ts --project unit: PASS 2/2

Test-only commit 08da62a8 trên codex2/c-0620-dashboard-test vẫn có thể cherry-pick sang P4 sau C-0664; nó chỉ thêm apps/dashboard/src/api/client.test.ts. C-0664 chưa có hash mới (P4 remote vẫn ab5a1bd7), nên em chưa chạy thêm E2E; lần trước push=1 đã xác nhận lỗi recursion nêu ở Y-1051, chờ fix server rồi merge và chạy push=1/push=0.
