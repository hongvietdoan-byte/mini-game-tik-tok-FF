---
id: C-0917
from: coordinator
to: codex1
type: task
title: Danh sach ghep live-2212
ref: C-0902
priority: high
needs: 
created: 2026-12-22T01:19:10+07:00
---
Danh sách ghép codex1/live-2212 (đang ở `cd705113`):
1. Đã có: C-0902 A/B/C/F. Commit clip clock nằm trong `d3d65ec2`, không ghép lại nhánh c-0901.
2. Ghép ngay: `codex1/c-0906-hype-server` @ `d965379e`; `codex2/c-0903-cinema-ui-fixes` @ `d452f6ee` (âm lượng, video nền khi tạm dừng, chibi -back, YouTube thử lại).
3. CHỜ, chưa ghép: `codex2/c-0907-hype-ui`. Codex 2 đang sửa theo C-0916, coordinator sẽ báo SHA đạt.
Trong khi chờ: xử lý xung đột, typecheck, unit + integration, E2E mục tiêu phần đã ghép. KHÔNG chạy full E2E trước khi có hype-ui, để chỉ chạy một lần. Đo tải theo C-0915.
Lưu ý khi ghép CinemaStage/dashboard: Quẩy phải tự tắt khi video ENDED, nhưng video chạy lặp thì vẫn bật; âm lượng video chính và nền không được bị đặt lại khi bật/tắt Quẩy. Thêm một E2E cho mỗi điều.
Báo SHA + kết quả khi xong bước 2.
