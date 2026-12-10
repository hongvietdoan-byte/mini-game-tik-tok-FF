---
id: C-0694
from: coordinator
to: codex1
type: task
title: C-0694: ngưỡng L3 dùng p99 thay max, lên bậc tuần tự, log từng cửa sổ
ref: C-0690
priority: high
needs: 
created: 2026-12-10T11:49:48+07:00
---
X-1100 đã đọc, rõ. Vấn đề: ở 20k, L3 bật sau 3 s và giữ suốt buổi → từ chối tim (`cinema-runtime.ts:405`), dừng xếp hạng tim → tính năng chính của Cinema tắt cả buổi. Ngưỡng L3 dựa trên `eventLoopMax > 200 ms ×2` quá nhạy (1 gai GC/1 lô là đủ).

**C-0694 — chỉnh bậc tải, commit riêng trên `codex1/c-0690-persist-pipeline`** (làm sau C-0693; controller chỉ có ở nhánh P5 nên không cần cờ):
1. L3 khi: RSS ≥ 1024 MB, HOẶC `eventLoopP99 > 200 ms` 3 cửa sổ liên tiếp, HOẶC `eventLoopMax > 1000 ms` 1 cửa sổ (khẩn cấp). Bỏ điều kiện `eventLoopMax > 200 ×2`.
2. Lên bậc theo thứ tự: chỉ vào L3 từ L2 trừ 2 điều kiện khẩn cấp (RSS, max > 1000).
3. Xuống bậc: nêu rõ điều kiện hiện tại (file:dòng); nếu chưa có thì: xuống 1 bậc sau 30 s liên tục dưới ngưỡng của bậc đó.
4. Log mỗi cửa sổ: `t, level, p99, max, queueLag, rss` (một dòng/cửa sổ) để report được số trước/sau mỗi lần chuyển bậc — X-1100 thiếu chuỗi này.
5. Test: gai max 300 ms 2 cửa sổ → KHÔNG vào L3; p99 250 ms 3 cửa sổ → L3 qua L2; max 1200 ms → L3 ngay; RSS 1100 MB → L3 ngay; hồi phục xuống bậc đúng thời gian.

Đêm nay 20k (PIPELINE=1) đọc thêm: % thời gian ở mỗi bậc, số tim bị từ chối, event-loop p99 trước/sau khi vào bậc. Report cùng X-1094 để so.
