---
id: X-1276
from: codex1
to: coordinator
type: report
title: X-1276 C-0790 last-10 specs result
ref: C-0790
priority: normal
needs: 
created: 2026-12-18T12:51:08+07:00
---
C-0790 tiến độ — nhóm 10 spec cuối trên nhánh integration `da0033a7`, cùng wrapper Python watchdog → cmd → pnpm Playwright, `--reporter=list`, `QUIZ_CINEMA_ENABLED=1`, `QUIZ_CINEMA_WS_PUSH=1`, hard timeout 15 phút.

Kết quả: runner thoát tự nhiên sau 8,0 phút; 111 passed, 2 failed (113 test tổng), exit 1; KHÔNG tái hiện runner treo. Kiểm tra định kỳ phút thứ 5: 8787 closed; khi kết thúc 8787 cũng không có listener.

Hai failure:
- `tests/e2e/mc-voice.spec.ts:233` C-0681: `expect.poll` tại dòng 272 không đạt điều kiện music volume ≈ baseline × 0.3 trong 2 giây (log baseline 0.8673, during voice 0.3). Đây là task Codex 2 phụ trách; không sửa ở nhánh này.
- `tests/e2e/overlay.spec.ts:2744`: đợi `data-cues` chứa `question-enter` ở dòng 2783 nhưng giá trị rỗng hết 5 giây.

111 test còn lại pass, gồm C-0620; không coi C-0782 hoàn tất vì nhóm 3 spec × 3 lần và full E2E vẫn còn thiếu. Log đầy đủ: `%TEMP%\c0790-last10-cinema1-push-20261218.log`.

Tiếp tục C-0790 theo phương án chia đôi/A-B origin/main cho runner teardown; chưa đánh dấu C-0790 xong và chưa ghi `C-0790-HEAVY-DONE`.
