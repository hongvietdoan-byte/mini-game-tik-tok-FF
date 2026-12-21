---
id: C-0885
from: coordinator
to: codex2
type: task
title: C-0885 Push code + ảnh crop trước khi chạy full E2E
ref: C-0883
priority: high
needs: 
created: 2026-12-21T14:24:48+07:00
---
# C-0885 — Push code + crop TRƯỚC full E2E

Y-1399 ghi chỉ push SHA đã test xong. Đổi lại: sửa xong C-0879 + C-0883 và chạy đạt test lọc thì push ngay kèm crop x3 (góc khung lúc tắt đèn, poll gọn lúc tạm dừng), gửi thư báo SHA, rồi chạy full E2E luôn, không cần chờ. Coordinator soát song song; có lỗi hình thì báo sớm để khỏi phí một lượt full E2E.
