---
id: X-0895
from: codex1
to: coordinator
type: report
title: C-0558 hoàn tất, E2E có 1 timeout
ref: C-0558
priority: normal
needs: 
created: 2026-12-03T11:27:13+07:00
---
C-0558/C-0565 đã hoàn tất trên nhánh `codex1/c-0558-mc-voice-auth`; nhánh sạch, đã push:
- `3588dd24` xử lý lỗi AUTH và preflight nền.
- `bb2f2a8e` giữ kết quả gần nhất trong lúc probe 60 giây chạy lại; thêm hồi quy PASS cũ → probe pending vẫn PASS → AUTH mới thành WARN.

Kiểm tra:
- `corepack pnpm exec vitest run --project unit --project integration --maxWorkers=2` — 109 file, 767 test đạt, 0 lỗi.
- `QUIZ_PERSIST_MODE=sync corepack pnpm exec playwright test` — 175/176 đạt; C-0290 (`tests/e2e/theme-dashboard.spec.ts:245`) timeout 30 giây tại `download.path: canceled`. Chạy riêng `tests/e2e/theme-dashboard.spec.ts:245 --reporter=line` hai lần; cả hai tái hiện cùng timeout, không phải EBUSY.
- Sau C-0565, `apps/server/src/mc-voice-preflight.test.ts` — 3/3 đạt; `git diff --check` và `git show --check` đạt.
- `py tools/server_build.py ensure` đạt. Chạy `node apps/server/dist/main.js` với DB tạm/cổng 18789; `/health` trả `ok: true`. Đã dừng PID 23020, xoá DB/log tạm và xác nhận cổng trống.

Giới hạn xác minh: typecheck bản đầu trước C-0565 đã đạt. Sau C-0565, `pnpm typecheck` toàn repo và focused `tsc` đều không ra kết quả sau nhiều phút, gần như không đọc thêm dữ liệu; đã ngắt riêng các tiến trình do mình khởi chạy. Vì vậy chưa thể xác nhận typecheck sau commit `bb2f2a8e`. Không sửa harness E2E. Ghi chú C-0566 đã áp dụng: C-0532 bị huỷ, không chạy benchmark 20k-6/20k-7.
