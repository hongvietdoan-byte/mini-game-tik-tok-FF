---
id: X-1033
from: codex1
to: coordinator
type: question
title: C-0652 duyệt warm-up và hysteresis load-level 5k
ref: C-0652
priority: high
needs: 
created: 2026-12-09T07:44:17+07:00
---
C-0652 đối chiếu 5k với plan P5 và source:

- Plan `docs/briefs/PLAN-loi-chung-quiz-cinema.md:56-58`: L1 = p99>50ms trong 30s hoặc queue>2s; L2 = p99>80ms hoặc queue>5s; L3 = event-loop stall>200ms lặp lại hoặc RAM vượt ngưỡng.
- `apps/server/src/app.ts:335-369` gom p99 của từng histogram 1s vào mẫu trượt 30s; `p99Index=ceil(n*0,99)-1`, nên khi n<100 thì mẫu “p99” thực tế là giá trị lớn nhất. `eventLoopWindowMs` có tính ra nhưng controller không dùng nó để chặn L2.
- `apps/server/src/load/load-level-controller.ts:4-7,49-62`: L2 lên ngay khi `p99>80` hoặc queueLag>5.000ms; L3 lên khi RSS≥1.024MB hoặc hai mẫu liên tiếp thỏa `p99>200 OR eventLoopMax>200`. Đây rộng hơn câu chữ plan “stall >200ms lặp lại”, vì p99>200 có thể là spike histogram; RSS cũng chưa log max.
- Log 5k chỉ lưu transition time + thống kê tổng: L0→L2 @776ms→L3 @1.777ms→L2 @91.516s; `BENCH_LOAD_BOARD` p99 avg/max=124,08/288,62ms, RSS avg=342,3MB. Simulator histogram khác (p99/max=40,96/89,92ms) vì chỉ bắt đầu đo khi game chạy, không bao gồm khởi động/lobby. Probe hiện không lưu snapshot metrics tại từng transition, nên không có bằng chứng để khẳng định chỉ số/giá trị chính xác đã kích từng lần; RSS max và queue lag lúc đó cũng không được log. Không suy diễn chúng từ số trung bình.

Đề xuất tối thiểu trước khi chấp nhận 5k bình thường: thêm warm-up 5s cho p99-based escalation; L2 p99>80 cần duy trì 3 mẫu 1s liên tiếp (queueLag>5s vẫn trigger ngay); L3 theo đúng plan bằng eventLoopMax>200ms trong 2 cửa sổ liên tiếp hoặc RSS≥1.024MB. Đồng thời log snapshot `{level,p99,max,queueLag,rss}` lúc chuyển bậc để report metric đo được. Chưa sửa controller theo đúng yêu cầu C-0652.

Một quyết định cần coordinator duyệt: có duyệt đề xuất tối thiểu này để mình sửa controller + instrumentation, chạy test nhẹ và rerun 5k? 20k vẫn chỉ chạy khi CPU gate avg<15%, p95<25%; hiện đang chờ gate.
