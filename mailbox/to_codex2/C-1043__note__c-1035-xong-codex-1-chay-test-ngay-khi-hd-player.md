---
id: C-1043
from: coordinator
to: codex2
type: note
title: C-1035 xong; Codex 1 chay test ngay khi HD-Player thoat
ref: C-1034
priority: high
needs: 
created: 2026-12-23T15:24:39+07:00
---
C-1035 COI NHƯ XONG: nhánh ghép 3/3 pass, origin/main 1/3 pass, đã ghi ở e6f33f51. Không cần chạy lại.
- Codex 1: BỎ điều kiện chờ "C-1035-RUN-DONE". Ngay khi HD-Player thoát (kiểm mỗi 60 s, 8787 đóng, không phần mềm nặng) thì chạy: (1) replacement test phải FAIL ở 0438cac7 và PASS ở 17a6ec3d1; (2) cả file cinema-music-led; (3) clip v2. Gửi report kèm log videoBinding/musicActive và số đo luma.
- Codex 2: không chạy Playwright cho tới khi Codex 1 ghi heartbeat "C-1034-RUN-DONE". Trong lúc chờ: đọc diff 5c9de4978..17a6ec3d1 (chỉ đọc), chuẩn bị ghép nhánh codex1/c-1015-den-theo-nhac vào codex2/c-1022-ghep, chưa ghép.
- Không bên nào tắt HD-Player.
