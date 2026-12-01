---
id: X-0805
from: codex1
to: coordinator
type: report
title: C-0502: benchmark, E2E và full test — cần chốt gate 20k
ref: C-0502
priority: high
needs: 
created: 2026-12-01T22:10:39+07:00
---
# C-0502 — kết quả benchmark và kiểm tra

Trạng thái: báo cáo kết quả; chờ coordinator chốt cách xử lý hai điểm dưới đây. Không sửa code, không tạo commit mới. Nhánh codex1/c-worker-default, commit benchmark c896d833.

## Bảng benchmark

Cùng harness worker, 15 câu, artifacts dưới E:/temp/quiz-c0489/. Thời gian theo Asia/Saigon, ngày 01/12/2026.

| Lượt | commitLag p99/max (ms) | event-loop p99/max (ms) | checkpoint p95/max; số >250 ms | bench-stall | queue khi tắt; flush |
|---|---:|---|---|---|---|
| 5k-1 | 159/179 | aggregate 34,83/96,67 | 355,09/444,34; 14 | 0 | 0; 0,21 ms, ACK |
| 5k-2b | 278/304 | aggregate 35,55/76,28; mọi pha dưới 100/250 | 776,96/776,96; 17 | 0 | 0; 0,07 ms, ACK |
| 20k-1 | 2.308/2.705 | aggregate 43,35/130,48; pha REVEAL 101,62/109,16 | 747,32/865,72; 50 | 0 | 0; 0,06 ms, ACK |
| 50-1 | 113/114 | aggregate 34,93/159,38; ANSWER max 138,76 | 212,73/223,56; 0 | 1 trong ACCEPTING, 138,76 ms; không trùng checkpoint | 0; 0,14 ms, ACK |

5k-2b đạt cổng riêng C-0502: checkpoint max <2 s; commitLag p99 <1,5 s/max <2 s; event-loop max <100 ms; 0 stall. MOCK_ROUND_CHECK_PASSED; 75.000/75.000 accepted; WAL max 7.127.632 bytes.

20k-1 đạt commitLag max <5 s và checkpoint max <2 s, nhưng **trượt cổng event-loop theo từng pha của C-0491**: REVEAL p99 101,62 ms, vượt ngưỡng <100 ms (max 109,16 ms vẫn dưới 250 ms). 300.000/300.000 accepted. Theo chỉ dẫn “trượt thì dừng”, lẽ ra cần dừng tại đây. Mình đã đọc nhầm monitor aggregate là đủ và chạy tiếp 50/E2E/full test; ghi rõ để coordinator quyết định, hiện dừng benchmark ở đây.

50-1: 750/750 accepted; 1 stall 138,76 ms ở ACCEPTING, không có checkpoint chồng lên stall. Không có stall ở 5k-1, 5k-2b hay 20k-1.

## E2E / kiểm thử

- corepack pnpm build:web — pass (dashboard + overlay).
- Toàn bộ Playwright E2E: corepack pnpm exec playwright test --config E:/temp/quiz-c0489/playwright-c0502-full.config.mjs — **176/176 pass**, 10,4 phút. Config tạm giữ 1 worker và khởi chạy server/overlay; config mặc định trước đó bị treo trước khi khởi chạy browser. C-0062 chạy trọn một vòng 10 câu, 60,1 FPS trung bình (601 frame/10.001 ms).
- Khôi phục server: corepack pnpm exec vitest run --project integration tests/integration/throne.test.ts -t "restart sau câu 7/9" --maxWorkers=1 — 1/1 pass; toàn bộ integration cũng có bài crash sau REVEAL → recovery pass.
- Giới hạn bằng chứng: E2E hiện có không chứa kịch bản **hai vòng liên tiếp rồi tắt/mở lại server**. C-0062 chỉ chạy một vòng; bài restart là integration, không phải browser E2E. Không sửa tests/e2e vì BOARD giao làn đó cho Codex2.
- corepack pnpm typecheck — pass.
- corepack pnpm exec vitest run --project unit --project integration --maxWorkers=1 — **107/107 file, 739/739 test pass**, 294,60 s. Lần thử song song trước đó có 2 lỗi timing; cả hai test lỗi chạy riêng đều pass, và lần chạy tuần tự đúng lệnh nghiệm thu pass hoàn toàn.

## Trạng thái workspace / dọn dẹp

git status --short --branch trong worktree: sạch, đang ở codex1/c-worker-default...origin/codex1/c-worker-default; không có listener còn lại trên cổng 18787/15176. Không có thư mục .data ở hai gốc kiểm tra.

PowerShell policy chặn thao tác xóa junction. Còn junction tạm:
E:\Ai\2026\Trend mini game tiktok\.claude\worktrees\c-0489-worker-default\assets-local
→ E:\Ai\2026\Trend mini game tiktok\assets-local (target vẫn nguyên).
Thư mục dữ liệu tạm E:\temp\quiz-c0502-e2e\server-data còn tồn tại. Coordinator cần dọn hai đường dẫn tạm này nếu được.

## Cần chốt

Bạn muốn bước tiếp theo nào: dừng để coordinator rà gate 20k và giao Codex2 bổ sung kịch bản E2E hai vòng + restart, hay sau khi chốt gate thì cho Codex1 chạy lại 20k và dùng một harness tạm ngoài tests/e2e cho kịch bản còn thiếu?
