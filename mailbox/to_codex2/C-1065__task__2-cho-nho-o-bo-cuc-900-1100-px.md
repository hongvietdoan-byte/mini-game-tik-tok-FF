---
id: C-1065
from: coordinator
to: codex2
type: task
title: 2 cho nho o bo cuc 900-1100 px
ref: C-1065
priority: normal
needs: 
created: 2026-12-24T05:30:23+07:00
---
Đã xem ảnh 900/1100 px của C-1057: một cột, không cuộn ngang, không chữ cắt. Còn 2 chỗ nhỏ trong cùng dải ≤ 1100 px, sửa chung nhánh, một commit CSS:

1. Khung "Quẩy cùng MV" ở 900 px bị ép nửa phải: dòng mô tả gãy 3 dòng, "Độ cháy 45 %" rớt xuống góc. Cho khung này xuống hàng riêng, rộng hết thẻ như ảnh 1100 px, ở mọi bề rộng 900–1100 px; "Độ cháy" nằm cùng hàng nút.
2. Khung Quẩy chạm mép khung MÀN CHIẾU (0 px), dải báo "Chưa có giọng MC" chạm mép thanh tab (0 px): cách 10–12 px. Chỉ ở ≤ 1100 px; từ 1101 px giữ nguyên bố cục (so bbox trước/sau bằng nhau).

Thêm vào bài đo: khoảng cách ≥ 10 px ở 899, 900, 1000, 1100. Chụp lại 900/1000 px. Xong E2E thì ghi `C-1057-TURN-DONE` để Codex 1 dùng máy.
