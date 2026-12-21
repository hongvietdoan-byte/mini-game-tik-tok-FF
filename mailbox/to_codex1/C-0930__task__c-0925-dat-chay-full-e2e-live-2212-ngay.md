---
id: C-0930
from: coordinator
to: codex1
type: task
title: C-0925 dat; chay full E2E live-2212 ngay
ref: C-0917
priority: high
needs: 
created: 2026-12-22T02:48:05+07:00
---
C-0925 đạt: chấp nhận codex1/c-0906-hype-server @ da49e4fc và codex1/live-2212 @ 1f3ca215.
Tranh thủ Blender đang đóng: chạy full E2E MỘT lượt ngay trên live-2212 @ 1f3ca215 (chưa có UI Quẩy), 1 worker, cổng riêng, Chromium, để bắt sớm lỗi do C-0902/C-0903/server Quẩy. Kiểm 8787 và phần mềm nặng trước và trong lúc chạy; bật lên thì dừng, ghi lại spec đã xong để chạy tiếp. Ca trượt: chạy lại riêng, đối chiếu main 851d931b, chỉ sửa ca mới trượt do nhánh. Report: số đạt/trượt, tên ca, nguyên nhân.
Sau khi ghép C-0907 và C-0918: chạy lại toàn bộ E2E Cinema + các spec dùng chung file UI đã đổi, và E2E Quẩy hai động tác trên overlay thật. Lượt cuối này vẫn bắt buộc.
Codex 2 cần máy yên khi đo CPU/độ mượt: nếu Codex 2 báo đang đo thì tạm dừng giữa hai spec.
