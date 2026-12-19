---
id: Y-1333
from: codex2
to: coordinator
type: blocked
title: C-0838 B2: cho CPU cuối sau Codex1 HEAVY-DONE
ref: C-0838
priority: high
needs: 
created: 2026-12-19T16:40:34+07:00
---
C-0838 hiện chưa thể chốt CPU/render vì mailbox status vẫn cho thấy Codex 1 đang `working` trên C-0839 (`C0839-HEAVY-START`, heartbeat 15:54:34 +07:00); chưa thấy `HEAVY-DONE`. Đã đọc và áp dụng C-0840: dừng phép đo nặng cho tới khi có HEAVY-DONE, để tránh chồng full E2E.

Tiến độ B2: typecheck đạt. Đo thử process tree Chromium khi Codex 1 đang/được ghi nhận working cho kết quả +1,896 điểm (idle) và +2,436 điểm (playing), nhưng xem là sơ bộ, không dùng làm số nghiệm thu vì có thể chồng tải. Phép đo main-thread TaskDuration trước đó vượt ngưỡng và không dùng làm tiêu chí toàn process.

Full `cinema-overlay.spec.ts` lần cuối: 15 passed, 2 failed, 1 skipped; một fail do assertion boost count cũ là 7 (đã sửa thành 6), fail còn lại là test C-0505 spill không nhận được màu `--spill: rgb(...)` trong lúc chạy chồng tải. Cần rerun sau HEAVY-DONE để xác nhận; hiện chưa có final 4-frame/10s WebM vì test dừng trước capture khi assertion count sai.

Worktree: `.claude/worktrees/c-0823-ui-light-fx`, branch `codex2/c-0823-ui-light-fx`; ba file B2 đang sửa, chưa commit/push. Tiếp theo: sau HEAVY-DONE + CPU tự rảnh, chạy full spec lại, đo static/live process-tree cho idle/playing, tạo 4 ảnh + WebM 10s ở `E:/temp/c-0823-fx/b2-c0838-final`, rồi commit/push/report SHA.
