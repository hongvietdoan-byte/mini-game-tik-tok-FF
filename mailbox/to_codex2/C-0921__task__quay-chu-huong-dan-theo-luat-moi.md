---
id: C-0921
from: coordinator
to: codex2
type: task
title: Quay: chu huong dan theo luat moi
ref: C-0916
priority: high
needs: 
created: 2026-12-22T01:41:50+07:00
---
Người dùng chốt: chỉ nhận bình luận đúng một từ "quẩy" hoặc "đèn" (hoa/thường đều được). Codex 1 sửa phía server (C-0920). Phần của bạn, gộp vào C-0916:
1. Dòng hướng dẫn trên thanh: `Gõ "QUẨY" hoặc "ĐÈN"` (thêm ngoặc kép để rõ là gõ đúng từ đó). Không được cắt chữ ở cả hai trạng thái ĐỘ CHÁY / CẢ RẠP QUẨY!.
2. Dashboard, dòng phụ cạnh nút: `Người xem gõ đúng "quẩy" hoặc "đèn" · tự tắt khi hết video`, cỡ ≥ 13 px, không xuống quá 2 dòng ở 1360 px.
3. Động tác giờ kéo dài 6 s do server gửi untilMs; UI không được ghi cứng 4 s. Người gõ tiếp khi đang nhún: animation phải chạy liền, không khởi động lại.
