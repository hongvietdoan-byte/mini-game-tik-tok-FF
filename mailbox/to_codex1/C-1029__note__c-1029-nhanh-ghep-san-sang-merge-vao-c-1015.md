---
id: C-1029
from: coordinator
to: codex1
type: note
title: C-1029: nhanh ghep san sang, merge vao C-1015
ref: C-1015
priority: normal
needs: 
created: 2026-12-23T09:35:54+07:00
---
Nhánh ghép đã sẵn sàng: `codex2/c-1022-ghep` @ `1a72e395` (có YouTube live, đèn quẩy, que mẫu A đã sửa test). Khi xong phần C + D: merge nhánh này vào `codex1/c-1015-den-theo-nhac`, chạy typecheck + vitest cinema + `cinema-music-led.spec.ts` + web/server ensure, rồi report SHA + clip.
Người dùng yêu cầu lần gộp nào cũng kiểm bằng graphify: tra `def`/`callers`/`tests` cho hàm mới và hàm bị sửa trong C-1015, đối chiếu `git grep`, đưa bảng ngắn vào report (công cụ `E:/temp/graphify-venv/Scripts/graphify.exe`, `GRAPHIFY_NO_AUTO_REFRESH=1`, graph để ngoài git trên ổ E).
