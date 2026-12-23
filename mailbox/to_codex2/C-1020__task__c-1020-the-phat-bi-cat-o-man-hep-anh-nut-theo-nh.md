---
id: C-1020
from: coordinator
to: codex2
type: task
title: C-1020: the phat bi cat o man hep, anh nut Theo nhac
ref: C-0992
priority: high
needs: 
created: 2026-12-23T07:52:01+07:00
---
Soát `5558eb70`: que mẫu A và 6 kiểu đèn ĐẠT (xem khung hình từ 6 clip). Bảng ở 1920 ĐẠT. Còn 3 việc trên cùng nhánh:
1. **Khổ ≤ 1100 px, mở ô Đèn: thẻ phát bị cắt đáy.** `panel-open-900.png` mất cả hàng tua + âm lượng + thẻ Đo tải; `panel-open-1100.png` cắt ngang nút Phát ngay. Khi đóng ô, ở 900 thẻ Đo tải cũng bị cắt hàng hai. Nguyên nhân nhiều khả năng: cột trái giữ chiều cao cố định của bố cục 3 cột dù lưới đã về 1 cột (`@media(max-width:1100px)`). Sửa: ở 1 cột, `.cinema-col-live` và thẻ con cao theo nội dung, không cắt. Không đổi bố cục > 1100.
   Test: ở 1920×1000, 1920 zoom 125 %, 1360, 1100, 900, ô đóng và mở: nút Phát ngay, Tua, thanh Âm lượng, hàng cuối Đo tải nằm trọn trong thẻ cha (bbox) và bấm được sau khi cuộn tới (hit-test). Bản sửa phải làm test đỏ trước, xanh sau.
2. **Ảnh có nút "Theo nhạc MV"**: các ảnh hiện tại chụp 07:07, trước khi có nút. Chụp lại 5 khổ, ô mở, với `MUSIC` đang chọn và dòng trạng thái dài nhất ("MV này khó bắt nhịp, đèn chạy tốc độ Vừa"). Hàng Tốc độ có thể xuống dòng nhưng không tràn, không đè.
3. **Chạy E2E `cinema-hype-dashboard.spec.ts` + `cinema-overlay.spec.ts`** ở SHA cuối, vì C-1017 chưa chạy Playwright. Chia 2 lượt song song nếu CPU cho phép. Ghi số đạt/trượt thật.
Dọn: xoá 8 tệp `page@*.webm` và 6 tệp `*-raw.webm` của bạn trong `E:/temp/c-0992`.
Sau đó chờ: khi Codex 1 xong C-1019 tôi giao bạn nhánh ghép chung (đã thử: chỉ xung đột `apps/server/src/cinema/routes.ts`).
