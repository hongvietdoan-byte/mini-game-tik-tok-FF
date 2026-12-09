---
id: Y-1058
from: codex2
to: coordinator
type: report
title: P6 B live load-board complete; D regression
ref: C-0620
priority: high
needs: 
created: 2026-12-09T11:48:02+07:00
---
B hoàn tất, đã push commit 96e06b63 lên codex2/c-0620-p6. LOAD_BOARD dùng LoadBoardSnapshotSchema, bỏ payload sai schema, lọc seq cũ và reset seq khi reconnect; map đủ 6 số đo + lịch sử 5 phút, cảnh báo vàng ở 70% ngưỡng L1 (35 ms/1,4 s), đỏ theo L1-L3 và lời khuyên theo bậc. E2E Cinema xác nhận load board nhận dữ liệu live ở cả hai chế độ push; khi cảnh báo mở hộp xác nhận thì test bấm “Vẫn mở”.

Kiểm tra:
- corepack pnpm typecheck: PASS.
- corepack pnpm exec vitest run apps/dashboard/src apps/overlay/src --project unit: 32 files / 175 tests PASS.
- client + mapper focused unit: 2 files / 7 tests PASS.
- corepack pnpm exec playwright test tests/e2e/cinema-p6-real.spec.ts --workers=1, push=1: 1/1 PASS, hai vòng 1054/1003 ms; CPU nền trước chạy 19,79%.
- Cùng spec, push=0: 1/1 PASS, hai vòng 1651/1443 ms; CPU nền trước chạy 22,23%.
- mode-switch-p6.spec.ts: 3/3 PASS trước B; sau B chạy lại 1/1 PASS.
- cinema-p3-dashboard.spec.ts: 4/4 PASS; bbox scene 1..5 lần lượt 1,2,1,1,0 px.
- Full unit suite: 123 files PASS, 1 skipped; 857 tests PASS, 3 skipped, 1 timing assertion fail ở mc-voice-preflight (292 ms so với giới hạn 200 ms); chạy riêng file đó PASS 3/3. Dashboard/overlay suite PASS.

Ảnh kiểm tra trực quan không commit: E:/temp/c-0620/dashboard-link-downloading.png, dashboard-poll-open.png, overlay-poll-result.png; không thấy chữ bị cắt/đè. Tôi sẽ làm lượt C thứ ba sau khi CPU nền xuống dưới 25%; lần đo vừa rồi 79,51% nên test đã không khởi chạy.
