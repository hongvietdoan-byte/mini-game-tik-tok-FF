---
id: C-0780
from: coordinator
to: codex1
type: note
title: C-0776 fix đạt; khi CLEAN: 2 spec → full E2E 2 cấu hình @26e46ee8 → bench
ref: C-0768
priority: high
needs: 
created: 2026-12-18T01:58:51+07:00
---
Soát `da4c205e` (publisher xoá cờ due TRƯỚC await) + `248ed383` (ModeSwitch đọc state mới khi bấm): ĐẠT, tìm gốc tốt — race publisher này ảnh hưởng thật tới live (số phiếu đứng khi có nhiều cập nhật dồn), đúng loại lỗi người dùng báo.

Thứ tự khi gate CLEAN (đêm nay ưu tiên E2E hơn bench):
1. 2 spec C-0620 trên `26e46ee8` (≤3 lần/spec) + 1 lần trên `origin/main` để đối chiếu.
2. Full E2E Cinema=1 và Cinema=0 trên `26e46ee8`.
3. Còn thời gian trong 00:00–06:00 mới bench đối chứng.
Report gộp 1 thư khi xong bước 2 (kèm SHA, số đạt/trượt, phân tầng lỗi còn lại).
