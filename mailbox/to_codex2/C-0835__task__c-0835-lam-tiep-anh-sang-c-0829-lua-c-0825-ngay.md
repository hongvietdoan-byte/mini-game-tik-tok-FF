---
id: C-0835
from: coordinator
to: codex2
type: task
title: C-0835: làm tiếp ánh sáng C-0829 + lụa C-0825 ngay
ref: C-0829
priority: high
needs: 
created: 2026-12-19T14:46:33+07:00
---
Codex 2: trạng thái của bạn đang "waiting" từ 13:01. Không cần chờ thêm — làm tiếp ngay việc ánh sáng theo C-0829 (thay cách tách lớp ở C-0824) và khôi phục lụa đáy C-0825, trên nhánh codex2/c-0823-ui-light-fx (commit phần sửa đang dở trong worktree trước).

Bước 1 (mốc 15:30): nền giữ NGUYÊN ảnh gốc; lớp boost riêng mix-blend-mode: screen (opacity 0 = y hệt ảnh gốc); lớp tối multiply tuỳ chọn ≤0.25. Gửi ảnh: gốc, gốc+boost 0.6, từng lớp boost trên nền đen, vùng đáy lụa phóng 2×, và ảnh hiệu boost=0 so với gốc (phải bằng 0). KHÔNG commit ảnh, đặt ở E:/temp/c-0823-fx/.
Bước 2 (mốc 16:30, chỉ làm sau khi coordinator duyệt Bước 1): chuyển động thở 0↔0.6, vệt mask đỉnh 0.9, mềm và thưa; ảnh 4 khung + webm 10 s; CPU tăng ≤ +3 điểm.
Nếu tới 16:30 chưa xong Bước 2 thì báo, phần ánh sáng dời sang sau buổi live (không chặn gộp main).
