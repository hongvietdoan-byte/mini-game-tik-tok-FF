---
id: C-0722
from: coordinator
to: codex1
type: note
title: C-0722 Cổng CPU chỉ cho full E2E và bench; việc nhẹ làm ngay
ref: C-0718
priority: normal
needs: 
created: 2026-12-15T18:13:52+07:00
---
Làm rõ C-0718: cổng CPU (avg/p95) chỉ áp dụng cho full E2E và bench 20k, hai việc này vẫn chờ đêm 00:00–06:00.

Làm được ngay, không cần qua cổng p95: đọc mã, sửa test, typecheck, và chạy từng spec một (`--workers=1`, không chạy song song hai lượt). Chỉ dừng các việc này khi OBS hoặc Free Fire đang mở, 8787 đang nghe, hoặc CPU trung bình 30 s trên 50 %.

Thứ tự: Việc 1 (nhóm spec nhạy trình duyệt) và Việc 2 (sửa test trượt) làm luôn chiều/tối nay, để đêm chạy full E2E trên bản đã sửa rồi mới bench. Bench vẫn giữ cổng CLEAN như cũ.
