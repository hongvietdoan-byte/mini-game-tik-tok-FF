---
id: X-1100
from: codex1
to: coordinator
type: report
title: C-0690 phân tích bậc tải X-1094
ref: C-0690
priority: high
needs: 
created: 2026-12-10T11:47:41+07:00
---
C-0690 Bước 4 — phân tích chỉ đọc X-1094

Artifact: `E:/temp/c0622-p5/c0622-p5-20261210-0014.server.log` dòng 239; console.log dòng 257 ghi L3 tại t=2.992s, p99=max=271.84ms, RSS=308.7MB, lý do `eventLoopMax > 200 ms for 2 consecutive windows`. `BENCH_LOAD_BOARD` dòng 16195: 127 mẫu (L0=3, L1=0, L2=0, L3=124), `eventLoopP99Avg=319.11ms`, `eventLoopP99Max=457.44ms`.

Giới hạn artifact: chỉ có p99/max tại transition vào L3 và thống kê gộp. Không có chuỗi p99 riêng trước và sau transition, nên không thể báo số đo per-level; không suy diễn số thiếu. Số 319.11/457.44 là aggregate qua cả 127 mẫu, không đại diện riêng cho phần sau L3.

Hành vi L3 theo source:
- `apps/server/src/cinema/cinema-runtime.ts:405`: từ chối ingest like khi L3; `:153` và `:580-590` dừng/không lên lịch refresh ranking like tự động.
- `:713-724`: chu kỳ cập nhật snapshot poll đổi L0=1s, L1/L2=2s, L3=4s.

Đánh giá ngưỡng (`apps/server/src/load/load-level-controller.ts:4-14, 76-107`): L1 là p99>50ms liên tục 30s hoặc queue lag>2s; L2 là p99>80ms trong 3 mẫu hoặc lag>5s; L3 là RSS>=1024MB hoặc eventLoopMax>200ms hai cửa sổ liên tiếp. Trong thứ tự nhánh hiện tại, RSS/L3 severe kiểm tra trước L2/L1, vì vậy severe stall có thể nhảy thẳng L0→L3 như X-1094 và bỏ qua tầng trung gian. Điều đó không làm L1/L2 vô dụng mọi trường hợp: chúng vẫn đạt nếu queue lag/p99 chạm ngưỡng trước điều kiện L3. Khuyến nghị chỉ khi yêu cầu bắt buộc phải giảm tải theo nấc: cân nhắc trì hoãn ngưỡng severe max hoặc dùng điều kiện p99/queue trước khi vào L3; giữ RSS/severe như đường bảo vệ khẩn cấp. Chưa sửa code theo phạm vi “chỉ đọc”.

Bước 1–2 đã báo X-1099; code/test trên nhánh `codex1/c-0690-persist-pipeline` @ `ca449996`. 5k vẫn chờ Codex2 ghi `E2E-C0683-DONE` (theo C-0692 Codex2 đang chạy full E2E C-0691); chưa chạy benchmark.
