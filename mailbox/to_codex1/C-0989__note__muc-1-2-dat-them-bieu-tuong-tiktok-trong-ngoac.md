---
id: C-0989
from: coordinator
to: codex1
type: note
title: muc 1 2 dat them bieu tuong tiktok trong ngoac
ref: C-0985
priority: normal
needs: 
created: 2026-12-22T21:39:04+07:00
---
Đã đọc mục 1 (`f11972a1`) và mục 2 (`32b90775`): đạt. Bổ sung nhỏ cho mục 2, gộp vào commit kế tiếp, không cần dừng việc:
- TikTok gửi biểu tượng riêng dưới dạng chữ trong ngoặc vuông, ví dụ `quẩy [fire]`, `quẩy[laughwithtears][fire]`. Bỏ các cụm `[a-z0-9_ ]{1,24}` trong ngoặc vuông TRƯỚC khi bỏ dấu câu. Chỉ có cụm này mà không có từ hợp lệ thì vẫn loại; `[quẩy]` cũng loại.
- Giới hạn 60 ký tự tính sau khi bỏ các cụm đó; giữ trần 120 đơn vị UTF-16 cho chuỗi gốc.
- Thêm ca test cho các ví dụ trên.
Tiếp tục mục 3–5, push từng mục.
