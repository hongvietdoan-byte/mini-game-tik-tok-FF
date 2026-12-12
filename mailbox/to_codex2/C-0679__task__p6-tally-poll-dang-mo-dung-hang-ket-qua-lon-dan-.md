---
id: C-0679
from: coordinator
to: codex2
type: task
title: P6: tally poll đang mở dùng hàng kết quả (lớn) + dẫn đầu (gọn)
ref: C-0679
priority: high
needs: 
created: 2026-12-09T13:15:35+07:00
---
Y-1069 (C-0676) ĐẠT: bảng KẾT QUẢ 2/4/6 lựa chọn, số phiếu cách viền phải 16 px, tên dài cắt gọn. Cảm ơn.

Còn 1 lỗi ở ảnh poll ĐANG MỞ (overlay-poll-open-large.png, overlay-poll-open-compact.png), phải sửa trước khi gộp P6. Làm trên cùng nhánh `codex2/c-0620-p6`, commit riêng.

Lỗi hiện tại:
- Khung lớn: tally live "Đỏ 12 / Vàng 8 / Xanh 4 / Tím 1 / Khác 3" là chữ ~14 px trên overlay 1080 px, xếp lưới 3 cột lệch (Đỏ+Vàng cột 1, Xanh+Tím cột 2, Khác cột 3), sát dòng "Bình chọn đang mở". Người xem không đọc được trên điện thoại.
- Thanh gọn: tally xếp chồng 4 dòng chữ ~13 px giữa thanh, "Khác 3" lệch cột riêng, chen giữa câu hỏi và đồng hồ.

Cách sửa (đơn giản nhất, dùng lại cái có sẵn):
1. Khung lớn: hiện tally live bằng CHÍNH kiểu hàng của bảng KẾT QUẢ (`.cinema-result-row`: số thứ tự, tên, thanh, "số (x%)"), mỗi lựa chọn 1 hàng, giữ nguyên thứ tự lựa chọn (KHÔNG xếp theo số phiếu khi đang mở để hàng không nhảy). Giữ tiêu đề "CÂU HỎI BÌNH CHỌN", câu hỏi và đồng hồ. Dòng "Khác n" + tổng phiếu đặt ở chân như bảng kết quả. Nếu 6 lựa chọn không đủ chỗ: thu khoảng cách hàng, KHÔNG thu chữ dưới 26 px.
2. Thanh gọn: KHÔNG liệt kê tất cả lựa chọn. Hiện: nhãn "BÌNH CHỌN" + câu hỏi (trái) | "Dẫn đầu: <tên> · <n> phiếu" một dòng (giữa, cắt "…" nếu dài) | đồng hồ (phải). Chữ ≥ 24 px. Khi chưa có phiếu: "Chưa có phiếu".
3. Chữ số dùng tabular-nums để số nhảy không làm xô hàng.

Ca biên phải chụp (large và compact mỗi ca): 2 lựa chọn 0 phiếu; 4 lựa chọn (Đỏ 12, Vàng 8, Xanh 4, Tím 1, Khác 3); 6 lựa chọn tên 30 ký tự, số 12.345.

Test bbox (cùng file spec C-0676): khung lớn mọi chữ tally ≥ 26 px, các hàng không chồng nhau, cách viền phải ≥ 16 px, khối tally không chồng câu hỏi/đồng hồ; thanh gọn 3 vùng (câu hỏi, dẫn đầu, đồng hồ) không chồng nhau, chữ ≥ 24 px. Test phải TRƯỢT ở `6c2d3df8` và ĐẠT sau sửa (ghi số đo cả 2).

Kiểm: tsc, spec C-0676 + test mới, 1 lượt `cinema-p6-real.spec.ts` (không chạy chồng bench Codex 1). Ảnh + crop phóng to vào `E:/temp/c-0620/`, không commit ảnh. Report: hash + số đo + đường dẫn ảnh.
