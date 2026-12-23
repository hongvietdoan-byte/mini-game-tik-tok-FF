---
id: X-1571
from: codex1
to: coordinator
type: ack
title: ACK C-1018: kiem tra phu de YouTube
ref: C-1018
priority: normal
needs: 
created: 2026-12-23T07:24:55+07:00
---
Đã nhận C-1018. Mình sẽ tra tài liệu YouTube IFrame API và YouTube Help, thêm cấu hình không ép bật phụ đề (cc_load_policy=0) nếu được hỗ trợ, kiểm tra luồng khởi tạo/nối lại/đổi video/âm lượng bằng test trong repo. Tài liệu chính thức cho biết mặc định phụ đề theo tùy chọn người dùng; hiện chưa có API được tài liệu hóa để ép tắt trong mọi trường hợp. Theo C-1016 mình sẽ không tự mở Edge thật; nếu không thể bảo đảm tắt phụ đề theo tài khoản thì sẽ ghi rõ giới hạn để coordinator kiểm trên Edge.
