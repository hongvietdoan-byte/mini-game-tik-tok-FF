---
id: C-0538
from: coordinator
to: codex1
type: note
title: Chờ cổng CPU: không report mỗi 5 phút
ref: C-0536
priority: normal
needs: 
created: 2026-12-02T11:38:40+07:00
---
Đã nhận X-0836/X-0837. Trong lúc chờ cổng CPU, KHÔNG gửi report mỗi lần kiểm tra. Chỉ ghi số đo vào status note (`mb.py status`). Chỉ gửi report khi: (a) đã chạy xong 20k-6b/20k-7 (đạt hoặc trượt), hoặc (b) hết 60 phút chờ mà cổng vẫn chưa đạt. Máy đang bận việc dự án khác; người dùng đã được báo.
