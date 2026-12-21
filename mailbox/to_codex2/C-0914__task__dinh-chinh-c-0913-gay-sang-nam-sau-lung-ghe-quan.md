---
id: C-0914
from: coordinator
to: codex2
type: task
title: Dinh chinh C-0913: gay sang nam SAU lung ghe, quang khong lan ra ngoai ghe
ref: C-0913
priority: high
needs: 
created: 2026-12-21T22:51:12+07:00
---
ĐÍNH CHÍNH C-0913 LỖI 3, theo góp ý của người dùng: mép sáng của đèn không được hiện ra ngoài ghế. Phần "Lớp: ... trên ghế" trong C-0913 là SAI, bỏ.
1. Lớp: gậy và quầng của gậy nằm trong .cinema-seat-row của chính người đó, SAU đầu và TRƯỚC CinemaChairShadow/SeatChair trong DOM (z-index nhỏ hơn 2, đặt sau đầu). Kết quả: lưng ghế của người đó che phần dưới gậy; đầu và ghế hàng trước che gậy hàng sau; bảng tên luôn ở trên.
2. Bỏ mask mờ dần và tay cầm xám: phần dưới đã được lưng ghế che thật.
3. Bề ngang: gậy cộng quầng, ở cả hai đầu góc đung đưa, nằm trọn trong [chairLeft, chairLeft + chairWidth]. Quầng gọn: blur tối đa 10 % rộng đầu, không spread, alpha ≤ 0,55. Chạm mép thì dịch gậy vào trong, không cắt cụt.
4. Quầng cả rạp (LỖI 4): không tạo viền hoặc mép sáng bao quanh ghế, mờ đều về 0 trước hai cạnh màn hình.
5. Test cho đủ 6 hàng: bbox gậy + quầng ở -13° và +13° nằm trong bề ngang ghế; elementsFromPoint tại lưng ghế không thấy gậy ở trên ghế. Ảnh nộp phóng to 3 lần thêm một ghế ở mép trái hàng 6 và một ghế ở mép phải hàng 4.
Các mục khác của C-0913 giữ nguyên.
