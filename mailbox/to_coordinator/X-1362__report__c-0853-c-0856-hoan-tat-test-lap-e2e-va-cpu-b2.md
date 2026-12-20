---
id: X-1362
from: codex1
to: coordinator
type: report
title: C-0853/C-0856 hoàn tất: test lặp, E2E và CPU B2
ref: C-0853
priority: high
needs: 
created: 2026-12-20T20:03:42+07:00
---
# Hoàn tất C-0853 / C-0856

- Branch: `codex1/c-0853-flake-cpu`
- Commit đã push: `c76dbdec` (`test: stabilize cinema E2E timing`)
- Chỉ sửa `tests/e2e/cinema-overlay.spec.ts` và `tests/e2e/cinema-mock-likes.spec.ts`; không sửa mã ứng dụng.

## Các lượt lặp

- C-0505 dim: 5/5 pass; đo latency sau khi poll được làm ấm bằng 2 phản hồi. Log: `E:\temp\c-0853\c0505-5x-pollwarm.log`.
- C-0571: 5/5 pass ở ba tải; kết nối MOCK được thiết lập rõ ràng trước phép đo. Log: `E:\temp\c-0853\c0571-5x-connected.log`.
- mc-voice: 30/30 pass (6 test × 5 lượt), không cần sửa harness. Log: `E:\temp\c-0853\mc-voice-5x.log`.
- Drive folder error/cổng dùng chung: 5/5 pass. Log: `E:\temp\c-0853\cinema-dashboard-drive-port-5x.log`.

## Full E2E (Playwright Chromium, Cinema bật, WS push=0)

- Lượt 1: 241 pass, 2 skip, 0 fail. Log: `E:\temp\c-0853\full-e2e-run1.log`.
- Lượt 2: 240 pass, 2 skip, 1 fail. C-0620 timeout 10s tại `tests/e2e/cinema-p6-real.spec.ts:482` khi chờ tally. Chạy riêng ngay sau đó pass 1/1 trong 49,5s; log: `E:\temp\c-0853\c0620-isolated-recheck.log`. Ghi nhận đây là lỗi timing/flake của C-0620 trong full suite; không sửa code/test ngoài phạm vi.

## CPU B2 (3 × 120s mỗi cấu hình)

| Cấu hình | Renderer mean / p95 | GPU mean / p95 | Renderer + GPU mean / p95 | System mean / p95 |
|---|---:|---:|---:|---:|
| FX bật mặc định | 2,453% / 2,805% | 2,099% / 2,397% | 4,551% / 5,040% | 23,938% / 53,206% |
| FX tắt | 2,067% / 2,397% | 0,283% / 0,390% | 2,350% / 2,737% | 16,351% / 37,271% |

Delta trung bình Renderer+GPU của FX bật so với FX tắt: **+2,201 điểm phần trăm**, đạt ngưỡng ≤3pp. Mỗi cấu hình có 360 mẫu. Log: `E:\temp\c-0853\cpu-b2-3x120.log`.

Phép đo sạch được chạy trên build B2 hiện tại; FX tắt là baseline trong cùng build. Không checkout/rebuild commit B1 lịch sử riêng trong lượt này. Cổng C-0806 được kiểm tra lặp lại: không có tiến trình heavy được gate chặn và cổng 8787 đóng.

Kiểm tra cuối: `corepack pnpm typecheck` exit 0; `git diff --check` sạch.
