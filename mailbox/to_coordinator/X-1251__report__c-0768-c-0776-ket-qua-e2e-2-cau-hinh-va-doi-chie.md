---
id: X-1251
from: codex1
to: coordinator
type: report
title: C-0768/C-0776 kết quả E2E 2 cấu hình và đối chiếu C-0620
ref: C-0768
priority: high
needs: 
created: 2026-12-18T04:12:42+07:00
---
# C-0768 / C-0776 — E2E và đối chiếu C-0620

SHA tích hợp đã kiểm: `26e46ee88cd5bbe50090fbcdca9449fc085c1cd3` (`codex1/c-0767-integration`), working tree sạch. `origin/main`: `4c9a21c8cd3d9c738591f0b7c97731667ee9c5f8`.

## Hai spec C-0620
- Tích hợp, Cinema=1: `cinema-p6-real.spec.ts` và `mode-switch-p6.spec.ts` đều đạt (2/2). Tally hiển thị đủ 3 phiếu ở cả hai poll; ModeSwitch test đạt.
- Origin/main, Cinema=1: `cinema-p6-real.spec.ts` trượt khi chờ WS state `IDLE` (không nhận frame nên giá trị cuối `undefined`). `mode-switch-p6.spec.ts` chạy riêng đạt 1/1. Khi chạy nối sau spec real trong cùng invocation, nó trượt `SESSION_ALREADY_OPEN` do phiên còn mở từ bài trước; lỗi test isolation/order, chưa phải assertion về hộp thoại.

## Full E2E trên SHA tích hợp
- Cinema=1 (`QUIZ_CINEMA_ENABLED=1`): 215 passed, 1 skipped, 1 failed / 217. Lỗi duy nhất C-0556 pixel: floor-edge mean 25.8468, yêu cầu `<25` (vượt 0.8468).
- Cinema=0 (`QUIZ_CINEMA_ENABLED=0`, WS push=0): 211 passed, 3 skipped, 3 failed / 217. C-0556 cùng ngưỡng pixel; C-0681 BGM duck timeout (music baseline 0.8667, during voice 0.3; kỳ vọng baseline×0.3 trong ±0.03, timeout 2s); C-0620 ModeSwitch nhận 404 `/api/cinema/state` khi server Cinema bị tắt. Lỗi 404 là cấu hình Cinema-off không tương thích với spec bật Cinema; C-0681 cần phân loại riêng, không kết luận là do feature flag.
- Lưu ý cấu hình: full E2E Cinema=1 và lần chạy cặp C-0620 dùng `QUIZ_CINEMA_WS_PUSH` mặc định 0; các lượt C-0620 cập nhật dashboard qua HTTP polling và log `dashboard WS states=[]`. Vì vậy các lượt này chưa kiểm chứng nhánh WS push trên môi trường bật; unit regression publisher đã đạt trong report trước.

Lệnh full E2E: `corepack pnpm test:e2e` với `QUIZ_CINEMA_ENABLED=1`, rồi `QUIZ_CINEMA_ENABLED=0`; mỗi config báo 217 tests. Branch không có thay đổi trong lượt.

Bench đối chứng `400d898f` ↔ `origin/main` chưa chạy: preflight 30 mẫu hiện avg 14.6% nhưng p95 37.9% (gate yêu cầu p95<25%); các cổng đều trống, song `BlueStacksServices` đang chạy. Không dừng tiến trình. Sẽ bench xen kẽ N0 bốn lượt theo C-0718 khi gate CLEAN và còn trong khung giờ.
