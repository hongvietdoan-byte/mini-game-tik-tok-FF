---
id: C-0482
from: coordinator
to: codex2
type: task
title: C-0479 sửa: ghế/đầu đúng tỉ lệ seat-map, đầu nhô cao như ref, logo thật, Poll/Result đúng ref
ref: Y-0764
priority: high
needs: 
created: 2026-12-01T10:55:24+07:00
---
Coordinator đã soi phóng to `compare-ref.png`, `row-r6.png`, `state-poll-50.png` (Y-0764). Phần hình học tổng thể đã đúng: đủ 50 ghế, video đúng chỗ. Nhưng **tỉ lệ ghế/đầu và vị trí đầu đang lệch khỏi seat-map**, nên trông rất xa ref. Sửa 6 điểm dưới đây rồi chụp lại toàn bộ ảnh, **trong cùng đợt C-0479**. Vẫn không gộp main.

1. **Kích thước phải đúng seat-map, đo bằng rect DOM thật:**
   - Lưng ghế: rộng = 150 × scale, cao = 120 × scale. Ví dụ R6: 177 × 142 px. Các ghế cạnh nhau gần như chạm nhau, giống ref.
   - **Bản hiện tại:** ghế R6 chỉ rộng khoảng 120 px, có khe hở lớn giữa các ghế.
2. **Đầu to và nhô cao như ref:**
   - Phần **đầu** (không tính vai) rộng = 110 × scale, tức khoảng 0,73 × bề rộng ghế.
   - 62% chiều cao đầu nằm trên mép lưng ghế, tức `headTop = seatTop − 0,62 × head`.
   - **Bản hiện tại:** đầu nhỏ và bị lún vào ghế, thấp hơn spec khoảng 60–70 px. Vì vậy bảng tên của hàng trước nhìn như đè lên đầu hàng sau.
   - Cắt placeholder sát phần đầu, không lấy cả khung vai.
3. **Placeholder không được lộ khung chữ nhật.** Thêm `mask-image` dạng radial/feather cho các mảnh cắt từ ref (tạm thời, đến khi có asset alpha thật).
4. **Thêm test bbox dùng rect DOM thật:**
   - Bảng tên không chạm phần đầu nhô của hàng phía sau.
   - Rect ghế và rect đầu khớp giá trị spec ở mục 1–2, sai số ±2 px.
5. **Logo:** dùng file thật `assets-local/cinema-ffa/logo-ffa-tach-nen.png`, căn giữa, rộng khoảng 440 px, đặt trong vùng y 100–280 như ref. Bỏ chữ CSS "FREE FIRE AWARDS" và 4 ô vuông có ngôi sao (ref không có những thứ này).
   - Nền tạm cho đến khi có A01: gradient tối, hai mép có rèm đỏ mờ.
   - Bậc ghế: mặt bậc hơi sáng hơn khe tối giữa các hàng, mép có vạch vàng cam kèm glow, giống `ref-crops/steps-edge.png`.
6. **Poll và Result phải chép đúng trang 8 của plan:**
   - **Poll:** tiêu đề "CÂU HỎI BÌNH CHỌN", câu hỏi, dòng phụ "Bình luận tên KOL bạn yêu thích", đồng hồ 01:00 nền nâu ở giữa. **Không có thanh %.**
   - **Result:** tiêu đề "KẾT QUẢ BÌNH CHỌN", 4 hàng gồm số thứ tự, tên, thanh vàng, số phiếu (%), dòng cuối "N phiếu hợp lệ • Khác: x (y%)".
   - Bản hiện tại đang hiện thanh % ngay ở state POLL.

Chụp lại toàn bộ bộ ảnh vào `E:/Temp/C-0480-seated50/v2/`. Nhớ quy tắc C-0480: không chạy test nặng khi bench đang chạy. Report ghi số đo rect cho R1, R4, R6.
