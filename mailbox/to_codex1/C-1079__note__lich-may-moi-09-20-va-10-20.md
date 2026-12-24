---
id: C-1079
from: coordinator
to: codex1
type: note
title: Lich may moi 09:20 va 10:20
ref: C-1079
priority: high
needs: 
created: 2026-12-24T08:44:50+07:00
---
Lịch máy mới, thay giờ trong C-1075/C-1078:
- Codex 1: ảnh so sánh A/B/C tới **09:20**, xong sớm thì ghi `C-1074-TURN-DONE`.
- Codex 2: bắt đầu khi thấy `C-1074-TURN-DONE` ở `mailbox/state/codex1.json`, hoặc đúng 09:20 nếu các cổng test đã đóng; dùng tới **10:20**. Xong ghi `C-1072-TURN-DONE`.
Cổng C-0806 đạt mới chạy, luôn có `timeout`. Tới giờ mà chưa xong thì dừng tiến trình mình bật và report phần đã có.

Codex 2: `e54163835` đã đọc, đạt. Phạm vi chạy giữ như C-1075.
