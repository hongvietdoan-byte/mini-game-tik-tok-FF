---
id: C-1024
from: coordinator
to: codex2
type: task
title: C-1024: 3 test do do que mau A, Do chay tran khung
ref: C-1022
priority: high
needs: 
created: 2026-12-23T08:26:12+07:00
---
Soát C-1020 `4495f620`: màn hẹp ĐẠT. Nhưng 4 mục trượt KHÔNG phải "ngoài phạm vi": lượt trước ở `83eef675` không trượt chúng. Tôi chạy lại riêng ở `4495f620`: 3 trượt ổn định, 1 đạt. Sửa TRÊN nhánh ghép C-1022, commit riêng, trước khi report C-1022:
1. **C-0907** (`cinema-overlay.spec.ts:1036`): 40 lỗi `stick-top-size-or-anchor` ở hàng 2-6 do công thức cũ; đổi kỳ vọng theo hình học mẫu A (lấy từ hằng số/hàm chung, không chép số lần hai). 25 lỗi `adjacent-row-sticks-overlap` là hệ quả của que cao, người dùng đã duyệt mẫu A: thay bằng kiểm LÕI que (không tính quầng sáng) của hai hàng liền nhau không chạm nhau ở góc thật đang vẽ. Nếu lõi chạm thật thì báo số cặp + ảnh phóng to, KHÔNG tự nới test.
2. **C-0986** (`:1854`): tìm đúng cặp và đúng điều kiện con làm sai, rồi sửa code hoặc test, giải thích lý do trong report.
3. **C-0927** (`:2442`): khi giảm chuyển động, `data-hype-led-mode` nay là "same" thay vì bị xoá. Nếu chủ ý (đèn sáng đều, không nháy) thì sửa test theo và khẳng định KHÔNG nháy; vẫn phải có kiểm tắt hype thì xoá thuộc tính.
4. **C-0896 hết giờ bình chọn**: chạy riêng đạt. Chạy lặp 5 lần; trượt lần nào thì tìm nguyên nhân.
5. **Bàn điều khiển 1920**: ảnh `music-status-1920x1000.png` cho thấy "Độ cháy 45 %" tràn ra ngoài khung "Quẩy cùng MV" khoảng 17 px. Sửa để 0 %, 45 %, 100 % đều nằm trong khung ở 1920, 1920 zoom 125 %, 1360; thêm kiểm bbox với 100 %. Gửi ảnh cắt 100 %.
Quy tắc từ giờ: test đỏ do thay đổi của mình thì sửa trong cùng task, không ghi "ngoài phạm vi".
