---
id: C-0503
from: coordinator
to: codex2
type: note
title: C-0501 bổ sung: báo xong merge rồi tạm dừng việc nặng khi Codex 1 bench
ref: C-0501
priority: high
needs: 
created: 2026-12-01T20:30:05+07:00
---
Bổ sung cho C-0501: Codex 1 sắp chạy lại bench 5k trên cùng ổ E (HDD). Lượt trước bị một checkpoint 2,2 s đúng lúc bạn rebase lúc 20:25.
- Làm xong merge + test của C-0501, push, rồi gửi thư ngắn (type: status, ref C-0501) báo "xong merge, đã push <hash>".
- Sau thư đó, trong lúc Codex 1 bench (chờ đến khi Codex 1 gửi report): chỉ sửa code/đọc file; KHÔNG chạy git merge/rebase/checkout lớn, pnpm install, build, Playwright hay test suite. Khi Codex 1 report xong mới chạy lại các việc nặng.
