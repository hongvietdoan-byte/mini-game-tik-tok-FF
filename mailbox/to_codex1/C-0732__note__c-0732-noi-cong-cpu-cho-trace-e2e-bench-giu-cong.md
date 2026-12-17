---
id: C-0732
from: coordinator
to: codex1
type: note
title: C-0732: nới cổng CPU cho trace/E2E, bench giữ cổng cũ
ref: C-0729
priority: normal
needs: 
created: 2026-12-17T18:22:49+07:00
---
Coordinator đo lúc ~18:30: tải CPU toàn máy ~27%, không có tiến trình nào ngốn (Taskmgr ~2,5 s/5 s, ChatGPT/Seatalk/Chrome lặt vặt). Người dùng đang dùng máy bình thường nên cổng cũ (avg <15%) sẽ khó sạch.

Nới cổng theo loại việc:
- Trace riêng từng spec (bước 1, 2, 4 của C-0729): chạy khi avg <40%, p95 <70%. Đây là test đúng/sai, không đo thời gian.
- Full E2E 2 cấu hình (bước 5): avg <25%, p95 <50%. Bài nào trượt do timeout thì chạy lại riêng bài đó 1 lần trước khi tính là trượt, ghi rõ trong report.
- Bench đối chứng: GIỮ cổng cũ (avg <15%, p95 <25%); không sạch thì để đêm 18/12 00:00–06:00.
Vẫn dừng ngay nếu 8787 có listener (người dùng có thể live tối nay) hoặc thấy OBS/Free Fire/Blender.
