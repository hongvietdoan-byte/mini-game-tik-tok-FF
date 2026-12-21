---
id: C-0923
from: coordinator
to: codex2
type: task
title: Quay: den ngan lai, nhay doi mau kieu concert
ref: C-0922
priority: high
needs: 
created: 2026-12-22T01:54:03+07:00
---
THAY C-0922 mục 1-4 và C-0916 mục 1-2 (người dùng xem bản C-0922: gậy quá dài, cột trái nối thành một vạch; muốn đèn nhấp nháy đổi màu như light stick ở concert). C-0916 mục 3 (bảng tên), 4 (cổng CPU) và C-0921 giữ nguyên.
Mẫu: E:/temp/hype-check/l3/led.mp4 (ảnh one.png). Diff đã chạy được: E:/temp/hype-check/led-concert.patch (viết trên c-0906 + c-0907; đưa vào nhánh của bạn, dọn gọn, bỏ hàm/biến thừa).

HÌNH (headH = headHeight ?? headWidth)
1. DOM mỗi hàng: gậy trước, đầu sau. Đầu/tóc che gậy, bảng tên trên cùng.
2. Chân gậy khuất SAU ĐẦU, không chạy xuống ghế nữa: pivotX = headLeft + headWidth * (0.5 + side * 0.32), pivotY = headTop + headH * 0.42. side = hàng chẵn +1, hàng lẻ -1 (phá thẳng cột).
3. top = max(994, min(headTop - headH * 0.4, nameplateTop - headH * 0.2)); height = pivotY - top. Rộng max(8, headWidth * 0.12). transform-origin 50% 100%.
4. Nghiêng ra ngoài side * 10°, lắc ±5° quanh góc đó, 1200 ms alternate. Quầng blur = headWidth * 0.1. Ở mọi góc, gậy + quầng không vượt bề rộng ghế; nếu vượt thì kẹp pivotX.
5. Party: CẢ người có gậy (bỏ lọc cột lẻ). Nhún vẫn chỉ cột chẵn. Ngoài party: chỉ người có action DEN.

ÁNH SÁNG (mọi gậy dùng chung một nhịp, kể cả khi chỉ 1 người gõ đèn)
6. Nhịp 600 ms = floor(giờ máy chủ / 600). Mỗi 8 nhịp đổi kiểu, lặp vòng:
   - same: tất cả cùng màu, đổi màu mỗi 2 nhịp, nháy theo nhịp;
   - alt: xen kẽ 2 màu theo (hàng + cột) % 2, hai nhóm đổi màu cho nhau mỗi nhịp, đổi cặp màu mỗi 4 nhịp;
   - wave: cùng màu, sóng sáng chạy ngang theo cột (lệch 120 ms/cột, chu kỳ 1200 ms).
   Màu: #ff2f9a #12b8ff #ffc21a #35f05a #a24dff. Nền: linear-gradient(90deg, màu 12%, #fff 44%, #fff 56%, màu 88%).
7. An toàn mắt: không quá 2 nháy/giây, độ sáng thấp nhất 0,6 (wave 0,5), không tắt hẳn, không chớp trắng toàn màn.
8. Hiệu năng: đúng MỘT bộ đếm giờ, chỉ chạy khi Quẩy bật và có gậy, dọn khi tắt/unmount; đổi màu bằng biến CSS trên phần tử cha, KHÔNG setState theo nhịp, không render lại React. Nháy bằng opacity.
9. fx tắt hoặc prefers-reduced-motion: gậy đứng yên, một màu.

ĐẠT KHI: test đo đủ 6 hàng (đầu ở trên gậy tại điểm giao; đỉnh cao hơn headTop trừ hàng 1 kẹp 994; gậy hai hàng liền nhau không giao nhau); test đủ 3 kiểu bằng đồng hồ giả; tắt Quẩy thì hết timer; cổng CPU C-0916 mục 4 đo với đủ 50 gậy. Nếu trượt CPU: báo số thô ngay, đừng tự bỏ hiệu ứng.
Nộp vào E:/temp/c-0916-hype/: mp4 8 s có đủ 3 kiểu, ảnh từng kiểu, ảnh 1 người gõ đèn. Báo SHA.
