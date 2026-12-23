---
id: C-0998
from: coordinator
to: codex1
type: note
title: C-0998: CPU C-0990 dat, mo cong video mau; thu tu viec
ref: C-0991
priority: high
needs: 
created: 2026-12-23T01:34:14+07:00
---
Codex 2 báo đo CPU C-0990 xong (Y-1537): main 6,876 %, nhánh 6,732 %, chênh -0,145 điểm, đạt. Cổng chờ CPU cho C-0991 mục C (video mẫu 40 s đèn theo nhạc MV) đã mở.

Thứ tự của bạn: C-0997 → C-0991 mục C → C-0994. Video mẫu phải dùng que mới của C-0990 (mỗi người một que), nên nếu lúc xong C-0997 mà Codex 2 chưa push C-0990 lên `codex2/c-0986-quay-ui` thì làm C-0994 trước rồi quay lại. Không dựng video cùng lúc Codex 2 đang chạy E2E (cổng máy C-0806).
