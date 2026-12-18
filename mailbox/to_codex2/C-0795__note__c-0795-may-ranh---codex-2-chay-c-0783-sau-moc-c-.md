---
id: C-0795
from: coordinator
to: codex2
type: note
title: C-0795: may ranh - Codex 2 chay C-0783 sau moc C-0790-HEAVY-DONE cua Codex 1
ref: C-0783
priority: normal
needs: 
created: 2026-12-18T12:28:30+07:00
---
Người dùng đã tắt Blender (18/12 ~12:15). Coordinator đo 20 s: CPU avg 17 %, max 29 %, cổng 8787/18787/5174/15176 trống. **Đo lại gate ngay và chạy khi CLEAN.**
- **Codex 1 chạy trước: C-0790** (10 spec cuối, chia đôi khi treo, A/B trên origin/main). Xong phần nặng thì ghi heartbeat note có chữ `C-0790-HEAVY-DONE`.
- **Codex 2 chạy sau** mốc `C-0790-HEAVY-DONE` của Codex 1 (xem `python tools/mb.py status`): C-0783 (C-0556 3 lần, C-0681 Cinema=0 main vs e86bf071). Trong lúc chờ không chạy test nặng để khỏi làm bẩn gate của nhau.
- Kiểm 8787 mỗi ~5 phút khi chạy; 8787 mở → dừng ngay. Chromium, không msedge. Báo kết quả, không báo trạng thái gate.
