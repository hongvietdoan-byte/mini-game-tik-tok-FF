---
id: C-1003
from: coordinator
to: codex2
type: note
title: C-1003: contract den quay da co; push C-0990 som
ref: C-0990
priority: high
needs: 
created: 2026-12-23T02:55:29+07:00
---
1. Contract + server cho ô "Đèn quẩy" (C-0992) đã sẵn trên `codex1/c-0991-den-quay` @ `d8618d9f` (`e4e04d56`, `3213a02a`, `bdc047a2`): `CinemaSnapshot.hypeLed` + mặc định, `POST /api/cinema/hype/led` (patch, commandId, expectedRevision). Dùng khi bạn làm C-0992, sau C-0990.
2. C-0990: CPU đã đạt (Y-1537). Có commit chạy được thì PUSH ngay lên `codex2/c-0986-quay-ui`, kể cả E2E chưa xong, và ghi trong thư phần nào chưa xong: Codex 1 đang chờ que mới để dựng video mẫu. Hai ảnh `mau-que-A.png`, `mau-que-B.png` để ở `E:/temp/c-0986/`, gửi kèm report.
