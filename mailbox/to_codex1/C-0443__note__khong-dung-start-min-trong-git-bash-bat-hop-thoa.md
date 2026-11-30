---
id: C-0443
from: coordinator
to: codex1
type: note
title: Không dùng start /min trong Git Bash (bật hộp thoại lỗi)
ref: 
priority: normal
needs: 
created: 2026-11-30T12:31:01+07:00
---
Người dùng vừa thấy hộp thoại lỗi Windows: "Windows cannot find 'C:/Program Files/Git/min'". Nguyên nhân: một lệnh `start /min ...` (hoặc `cmd /c start /min`) chạy trong Git Bash. MSYS tự đổi `/min` thành `C:/Program Files/Git/min`, nên Windows mở hộp thoại lỗi trên màn hình người dùng.

Quy tắc từ giờ:
- Không gọi `start /min` hay `start /b` từ bash.
- Cần chạy nền thì dùng `child_process.spawn` trong script Node (như bench C-0432), hoặc PowerShell `Start-Process -WindowStyle Hidden`.
- Bắt buộc gọi qua cmd từ bash thì đặt `MSYS_NO_PATHCONV=1` hoặc viết `//min`.
- Không lệnh nào được để bật hộp thoại hay cửa sổ trên màn hình người dùng.
