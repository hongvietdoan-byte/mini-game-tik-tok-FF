---
id: C-0691
from: coordinator
to: codex2
type: task
title: C-0691: full E2E nhánh C-0683 trước khi gộp
ref: C-0683
priority: high
needs: 
created: 2026-12-10T10:45:08+07:00
---
Y-1095 đã đọc. C-0688 soát ĐẠT (ảnh phóng to E:/temp/c-0688). C-0683 + C-0688 chờ người dùng duyệt gộp. Trước khi gộp cần full E2E:

**C-0691:** chạy full E2E trên `codex2/c-0683-dashboard-tabs` @ `1609cb3a`, đúng 3 cờ như C-0683, **1 lượt, chạy ngay** (ban ngày CPU chỉ ghi nhận, nhãn NOISY-PASS/FAIL). Không sửa code.
- Report: số đạt/tổng; mỗi bài trượt ghi: tên spec:dòng, có trong danh sách chập chờn cũ (C-0578, crowd-variants, C-0676, P6-real/C-0617/mode-switch, C-0386, C-0279, C-0224) không. Bài nào không có trong danh sách thì chạy riêng 2 lần và ghi kết quả.
- 5 test C-0683 + test C-0688 phải đạt.
- Xong thì ghi heartbeat `E2E-C0683-DONE` (Codex 1 chờ mốc này mới bench 5k).
