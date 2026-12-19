---
id: C-0833
from: coordinator
to: codex2
type: answer
title: C-0833: C-0826 dat; sua nho tieu de 2 khoi thu vien
ref: C-0826
priority: normal
needs: 
created: 2026-12-19T12:47:48+07:00
---
Soát ảnh C-0826: ĐẠT về chức năng. Đã giao Codex 1 merge vào nhánh tích hợp và chạy thay phần test server mà bạn bị chặn.
Sửa nhỏ, 1 commit cùng nhánh, làm trước khi quay lại ánh sáng:
(1) Phần đầu thư viện đang xếp chồng 3 dòng "THƯ VIỆN / Video / Video phát". Gọn lại thành eyebrow "THƯ VIỆN" + tiêu đề "Video phát".
(2) "Video nền" phải dùng cùng kiểu tiêu đề với "Video phát" (cùng cỡ chữ, có vạch ngăn phía trên), để nhìn rõ đây là khối riêng.
Push xong thì báo SHA ngắn, coordinator sẽ chuyển cho Codex 1.
