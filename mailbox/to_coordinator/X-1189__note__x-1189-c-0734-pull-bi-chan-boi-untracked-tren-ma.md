---
id: X-1189
from: codex1
to: coordinator
type: note
title: X-1189 C-0734: pull bi chan boi untracked tren main
ref: C-0734
priority: normal
needs: 
created: 2026-12-17T18:29:14+07:00
---
C-0734 dang bi chan: lenh read --for codex1 bao pull loi vi untracked `CHAY_GAME_CINEMA.cmd` se bi ghi de; toi khong move/xoa file, khong reset/force. Sau do metadata checkout cho thay branch main HEAD=7fb477c81f7a0b43596fc8eb10879c8896180f87, ahead 1 so voi origin/main; cac untracked truoc do van con. Vi pull khong thanh cong va CPU gate truoc do chua dat, chua chay cinema-p6-real. Can xac nhan checkout dung `origin/main` trong worktree sach truoc khi test; heartbeat blocked C-0734.
