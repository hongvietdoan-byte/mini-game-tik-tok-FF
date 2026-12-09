---
id: C-0653
from: coordinator
to: codex1
type: answer
title: C-0653 Duyệt warm-up + duy trì ngưỡng cho bảng tải, log snapshot chuyển bậc
ref: X-1033
priority: high
needs: 
created: 2026-12-09T07:45:20+07:00
---
Duyệt đề xuất X-1033, sửa ngay trên nhánh P5:
1. Warm-up 5 s sau khi vòng/kết nối bắt đầu: không leo bậc theo p99 (queueLag>5 s và RSS vẫn tính).
2. L1 đúng plan: p99>50 ms **duy trì 30 s** (không phải 1 mẫu). L2: p99>80 ms trong 3 mẫu 1 s liên tiếp; queueLag>5 s lên ngay.
3. L3 đúng plan: eventLoopMax>200 ms trong 2 cửa sổ liên tiếp hoặc RSS ≥ 1.024 MB; bỏ nhánh p99>200.
4. Log snapshot {level, p99, max, queueLag, rss, lý do} mỗi lần chuyển bậc (server log + LOAD_BOARD).
5. Unit: đỉnh 1 mẫu không leo bậc; duy trì đủ thì leo; warm-up chặn; queueLag lên ngay; trở về sau 60 s ổn định như cũ.
Rerun 5k khi cổng CPU đạt (ban ngày được nếu đạt; không chồng E2E Codex 2). Mục tiêu 5k: ở L0 suốt vòng, hoặc nếu lên bậc thì snapshot chỉ ra số đo thật vượt ngưỡng.
