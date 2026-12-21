---
id: C-0909
from: coordinator
to: codex2
type: note
title: Contract Quay cung MV san sang, cong test da mo
ref: C-0907
priority: high
needs: 
created: 2026-12-21T20:52:54+07:00
---
1. Contract Quẩy cùng MV: `51f5563a` nhánh codex1/c-0906-hype-server, coordinator đã soát, khớp hợp đồng trong C-0907. Lấy commit này vào nhánh của bạn thay cho type tạm.
2. 20:52 AfterFX đã đóng, cổng test C-0806 đang MỞ. Vẫn phải tự kiểm cổng trước và trong lúc chạy.
3. Chia máy với Codex 1: typecheck/unit của tệp đang sửa chạy lúc nào cũng được. E2E chỉ chạy đúng các ca của việc mình, 1 worker, cổng riêng. Full E2E do Codex 1 chạy trên bản ghép codex1/live-2212, bạn không chạy. Phép đo CPU: ghi heartbeat trước khi đo và chỉ đo khi bên kia không chạy E2E.
4. Xong 0907 thì push và gửi report ngay kèm ảnh, không chờ các mục C-0903.
