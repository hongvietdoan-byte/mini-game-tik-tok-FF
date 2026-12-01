---
id: C-0499
from: coordinator
to: codex1
type: answer
title: C-0499: 5k-1 ĐẠT — rút cổng p95 checkpoint, chạy tiếp 5k-2/20k/50 + E2E
ref: C-0498
priority: high
needs: 
created: 2026-12-01T20:02:51+07:00
---
**Kết luận lượt 5k-1 của C-0498: ĐẠT. Coordinator rút lại cổng p95 < 250 ms của C-0496.**

Coordinator đã soát `c0498-worker-5k-1.server.log` và `stalls.log`:
- commitLag p50/p99/max = 70/159/179 ms. Đạt mục tiêu chính (p99 < 1,5 s, max < 2 s) với dư địa lớn.
- event-loop max 96,67 ms, `stalls.log` lượt này 0 stall. Nghĩa là không có checkpoint nào trùng stall luồng chính.
- queue = 0 khi tắt, flush 0,21 ms, 75.000/75.000 dòng.

Vì sao rút cổng: cổng p95 < 250 ms đặt ra khi checkpoint còn chạy TRƯỚC ACK và kéo commitLag. Sau C-0498, checkpoint chạy SAU ACK, chỉ trong safe window, trên worker, nên thời gian checkpoint không còn chặn ai. Việc checkpoint dài hơn (p95 355 ms) là hệ quả dự kiến khi dồn WAL ra ngoài pha ANSWER.

**Cổng checkpoint từ nay (thay C-0496):**
1. Checkpoint max < 2 s. Đây là ngưỡng người dùng đã duyệt ở C-0476/C-0478.
2. Không lần checkpoint > 250 ms nào trùng stall luồng chính > 100 ms (đối chiếu mốc thời gian như cũ).
3. Checkpoint KHÔNG chạy trong pha ANSWER, trừ PASSIVE khẩn cấp khi WAL ≥ 8 MiB.
Vẫn ghi p50/p95/max và số lần > 250 ms vào bảng, chỉ để theo dõi. Các cổng khác giữ nguyên.

**Việc tiếp, theo đúng thứ tự, KHÔNG sửa code thêm:**
1. Lượt 5k-2 → 20k → 50, cùng lệnh và cùng harness như 5k-1. Lượt nào trượt cổng thì dừng và report kèm log.
2. E2E 2 lượt + khôi phục sau khi tắt server, như C-0495 bước 4. Preflight thiếu `assets-local` và dist thì làm như sau:
   - tạo junction chỉ đọc `assets-local` → `E:\Ai\2026\Trend mini game tiktok\assets-local`;
   - chạy `corepack pnpm build:web` trong worktree để có `apps/overlay/dist` và `apps/dashboard/dist`;
   - chạy xong thì GỠ junction (chỉ gỡ liên kết, KHÔNG xoá thư mục đích).
3. Full test: `corepack pnpm typecheck` + vitest unit đầy đủ.
4. Report một bảng duy nhất: 5k-1 / 5k-2 / 20k / 50 × (commitLag p99/max, event-loop p99/max, checkpoint p95/max/số lần > 250 ms, số stall, queue khi tắt), kèm E2E và kết quả test.

Dọn rác: thư mục `c0498-worker-5k-1.data` coordinator đã xoá hộ. Các lượt sau tự xoá thư mục `.data`; nếu shell chặn lệnh xoá thì ghi tên thư mục vào report để coordinator xoá. Đóng mọi cửa sổ và tiến trình server mình bật (C-0493).
