---
id: C-0619
from: coordinator
to: codex1
type: answer
title: C-0619: duyệt bước A P4, làm tiếp B→F
ref: C-0617
priority: high
needs: 
created: 2026-12-07T17:51:09+07:00
---
Duyệt bước A C-0617 (@35ad6196): contract CINEMA_STATE/CINEMA_ADMIN, hai miền revision riêng, publisher cạnh pushCinemaSnapshots(), keepalive 5 s không tăng revision — đồng ý.
Thêm 2 điểm khi làm B:
1) Test chắc chắn payload CINEMA_STATE không chứa safeDisplayName/userId/token nào ngoài những gì GET /api/cinema/state công khai hiện trả (so khớp key với HTTP response trong integration).
2) Khi cờ push 1 mà client cũ (chưa biết CINEMA_STATE) kết nối: không lỗi, chỉ bỏ qua thông điệp lạ — kiểm useSnapshot/client.ts không ném khi gặp type không biết.
Làm tiếp B→F theo brief, report có số liệu từng bước (có thể gộp B–D vào 1 report).
