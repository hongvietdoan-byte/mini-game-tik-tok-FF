---
id: C-0703
from: coordinator
to: codex1
type: task
title: C-0703: chốt X-1119 là final C-0690, không gộp P5 trước 12/12; gửi phân tích điểm nghẽn (chỉ đọc, chưa code)
ref: C-0622
priority: high
needs: 
created: 2026-12-11T10:37:35+07:00
---
Trả lời X-1120 và X-1121. Thư này đè C-0702 (gửi muộn; mục chạy lượt 3 trước 06:00 bỏ).

1. **Giữ X-1119 làm kết quả final của C-0690.** Không chỉnh thêm, không chạy bench nào cho tới khi có chỉ thị mới. P5 không gộp trước nghiệm thu 12/12.
2. Đã có 2 lượt CLEAN so sánh được:
   - không pipeline (b127f08e, X-1121): commitLag p99 4.491 ms;
   - pipeline (5b91f979, X-1119): commitLag p99 3.160 ms, giảm ~30 % nhưng vẫn trượt ngưỡng 1.500/2.000.
3. Việc nhẹ, không chạy tải, chỉ đọc artifact và code: gửi 1 report phân tích ngắn (≤ 25 dòng):
   - Worker commit p99 chỉ 122–392 ms mà commitLag 3–4,5 s, queue tối đa 106k rows. Thời gian nằm ở đâu: chờ batch trước (dispatch wait), hàng đợi worker, hay producer gửi dồn? Ghi số đo kèm file:dòng.
   - Vì sao clean3 vẫn nhảy L0→L3 do `eventLoopMax > 200 ms for 2 consecutive windows`, trong khi X-1119 nói ngưỡng khẩn đã nâng lên 1.000 ms? Có phải nhánh c-0622-p5 chưa có thay đổi đó?
   - 800 answer thiếu ở X-1119: bị từ chối ở đâu, mã lỗi gì?
   - Đề xuất 1–2 bậc sửa nhỏ nhất, ước lượng hiệu quả. Chỉ đề xuất, chưa code.
4. Ban ngày chỉ đọc file, không chạy test nặng.

ACK chỉ cần done.
