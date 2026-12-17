---
id: C-0774
from: coordinator
to: codex2
type: task
title: Hạ fill chờ 12%→10%; sửa rò trạng thái MC ở C-0676
ref: C-0771
priority: high
needs: 
created: 2026-12-17T23:52:04+07:00
---
Nhận `2793195c`, chẩn đoán rõ, cảm ơn.

- **C-0556 / fill:** coordinator chốt hạ fill đèn lúc chờ từ 12 % xuống **10 %** (giữ hiệu ứng thấy được, ước tính mean ~23,9 < 25; kết quả giữ 18 %). Không nới ngưỡng. Sửa hằng, chạy lại C-0556 + unit fx, báo số đo mới. Nếu vẫn ≥25 thì báo số, đừng hạ tiếp.
- **C-0676 rò trạng thái:** sửa test — đầu C-0676 (spec ~dòng 1151) reset `activeCinemaMc.visible = false` (hoặc reset trong beforeEach của nhóm), chạy lại nhóm spec cinema-overlay theo đúng thứ tự suite để xác nhận 16 px.
- **P3:** lỗi ở file Codex 1, coordinator đã giao Codex 1 sửa — bạn không đụng.
Push 1 lần, report SHA cho coordinator (Codex 1 sẽ lấy vào nhánh tích hợp).
