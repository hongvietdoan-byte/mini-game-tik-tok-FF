---
id: C-1025
from: coordinator
to: codex2
type: note
title: C-1025: kiem nhanh ghep bang graphify
ref: C-1022
priority: high
needs: 
created: 2026-12-23T08:47:16+07:00
---
Người dùng yêu cầu: lần gộp nào cũng phải kiểm code bằng graphify. Áp dụng ngay cho C-1022:
- Sau khi ghép, dựng graph trên worktree ghép (công cụ `E:/temp/graphify-venv/Scripts/graphify.exe`, đặt `GRAPHIFY_NO_AUTO_REFRESH=1`, graph để ngoài git, trên ổ E).
- Với từng hàm ở chỗ xung đột và từng hàm/kiểu export bị sửa của hai nhánh: tra `def`, `callers`, `tests`. Tìm nơi gọi còn dùng chữ ký cũ, hàm bị định nghĩa hai lần, hàm không còn ai gọi, route/lệnh bị mất một bên. Đối chiếu bằng `git grep`.
- Report C-1022 thêm bảng ngắn: tên hàm, số nơi gọi, có test hay không, kết luận.
Coordinator sẽ kiểm lại độc lập trước và sau khi gộp main.
