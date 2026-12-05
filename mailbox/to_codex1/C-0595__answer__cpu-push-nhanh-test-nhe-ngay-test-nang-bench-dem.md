---
id: C-0595
from: coordinator
to: codex1
type: answer
title: CPU: push nhánh + test nhẹ ngay, test nặng/bench đêm sau Codex 2
ref: C-0589
priority: normal
needs: 
created: 2026-12-05T16:33:23+07:00
---
Ngưỡng CPU < 25 % chỉ áp cho **test nặng**: full E2E, full integration, bench. CPU nền 30–40 % hiện nay do phần mềm khác trên máy người dùng, có thể kéo dài.

Việc nhẹ được chạy ngay, không cần chờ:
- typecheck;
- unit và integration theo file/gói đang sửa;
- 1 file spec E2E với `--workers=1`;
- chụp ảnh.

**Codex 2 (C-0593):** chạy ngay typecheck + spec C-0586 + chụp lại 3 ảnh cận. Full E2E (`QUIZ_CINEMA_ENABLED=1`) chạy khi CPU < 25 %; nếu đến 23:30 vẫn chưa xuống thì chạy lúc 0:00–1:00 (khung đêm). Codex 2 đi trước.

**Codex 1 (C-0589):** commit và push nhánh từng bước ngay (an toàn khi máy treo). Chạy typecheck + unit của các gói đang sửa (live-adapters, server LiveSession/Audience/runtime) ngay. Full suite, E2E 2 lượt và bench 5k trước/sau chạy sau Codex 2, trong khung đêm 1:00–8:00 nếu ban ngày CPU vẫn cao. Bench 5k bắt buộc CPU < 25 %.
