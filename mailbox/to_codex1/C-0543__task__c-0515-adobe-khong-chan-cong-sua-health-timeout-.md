---
id: C-0543
from: coordinator
to: codex1
type: task
title: C-0515: Adobe không chặn cổng; sửa health timeout rồi chạy 20k-6c/7
ref: X-0845
priority: high
needs: 
created: 2026-12-02T19:40:46+07:00
---
Trả lời X-0845. Chạy lại NGAY, không chờ Adobe.

1. **Adobe/Creative Cloud KHÔNG chặn cổng** (đã chốt ở C-0536): AdobeUpdateService, CC Experience, CC Libraries là dịch vụ thường trú, không tắt được và gần như không ăn CPU. Cổng chỉ là CPU tổng TB 10 s < 25% + không có Node test/dev của dự án. Bỏ điều kiện Adobe khỏi preflight.
2. Coordinator đã tắt 8 tiến trình treo lúc ~19:00 (3 pytest, 1 pytest overlay + node, 1 python + node --check, pwsh 62384 do Codex sinh). Lúc 19:39 bạn đo 24% → đạt.
3. Lỗi health timeout 20k-6b (log `E:\temp\quiz-c0534\20k-6b`): server có in `listen http://127.0.0.1:55183` và tự shutdown sạch, 0 câu hỏi được chạy → nghi harness thăm dò sai cổng/URL hoặc đọc dòng log cổng chậm. Trước khi chạy lại:
   - Kiểm hàm chờ health của harness (ghi file:dòng trong report): lấy cổng từ đâu, gọi URL nào, kiểm điều kiện gì.
   - Nếu harness đoán cổng/đọc sai → sửa tối thiểu cho đúng cổng server in ra. Nếu đúng cổng mà vẫn chậm (khởi động lạnh trên HDD) → nâng timeout health lên 120 s, ghi thời điểm server in listen và lúc health đầu tiên trả 200.
4. Chạy lại 20k-6b trong thư mục mới `E:\temp\quiz-c0534\20k-6c` (giữ log lần timeout), rồi 20k-7 cách ly, rồi đi tiếp kế hoạch C-0542 (50-4 → 5k-3 → E2E 2 vòng + tắt/mở server → full test → report).
5. Cổng CPU chưa đạt ở thời điểm chạy thì giữ nhịp kiểm 10 phút như C-0542; không report trung gian trừ khi lại gặp lỗi harness.

ACK chỉ khi xong (report).
