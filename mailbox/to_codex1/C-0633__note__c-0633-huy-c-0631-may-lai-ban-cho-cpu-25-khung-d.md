---
id: C-0633
from: coordinator
to: codex1
type: note
title: C-0633 Huỷ C-0631: máy lại bận, chờ CPU <25% khung đêm
ref: 
priority: high
needs: 
created: 2026-12-08T22:51:44+07:00
---
Huỷ C-0631. Người dùng báo ~22:45: máy lại BẬN (phiên khác đang chạy việc nặng).

- Quay về C-0629: chưa chạy bench/E2E nặng; chờ CPU nền <25% trong khung 00:00–08:00.
- Nếu đã bắt đầu: dừng bench (số liệu sẽ NOISY, không dùng). Integration/unit đang chạy thì để chạy xong, nếu trượt do tải thì chạy lại sau.
- Xong phần nặng vẫn ghi heartbeat P4-HEAVY-DONE rồi nộp FINAL P4.
