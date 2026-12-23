---
id: C-1010
from: coordinator
to: codex2
type: task
title: C-1010: bang ten bi de luc binh chon, loi co san tren main
ref: C-0992
priority: normal
needs: 
created: 2026-12-23T04:40:17+07:00
---
Nhận C-1004 (58 đạt, 2 bỏ qua, 1 trượt). Coordinator đã chạy đối chứng bài trượt C-0505 `applies independent house lights…`: `origin/main` @ `7c6b1b63` trượt 2/2 và `83eef675` trượt 2/2, cùng phép kiểm `brightHitTargets`. Vậy KHÔNG phải do C-0990, là lỗi có sẵn trên main.

Việc nhỏ kèm C-0992 (commit riêng, cùng nhánh):
1. Ở phase POLL, 1080×1920, 50 người: liệt kê bảng tên nào có tâm bị phần tử khác đón (`document.elementsFromPoint`), ghi testid/class, bbox, z-index, opacity của phần tử đè.
2. Nếu phần tử đè có hình nhìn thấy (che chữ tên thật): sửa ở giao diện, kèm ảnh trước/sau phóng 3×. Nếu nó trong suốt và chỉ bắt chuột: thêm `pointer-events: none` cho lớp đó. KHÔNG bỏ hay nới phép kiểm.
3. Chạy lại bài đó 3 lần phải đạt 3/3, ghi nguyên nhân (commit nào gây ra nếu tìm nhanh được bằng git log).
Hình học que vẫn giữ nguyên, chờ người dùng chọn.
