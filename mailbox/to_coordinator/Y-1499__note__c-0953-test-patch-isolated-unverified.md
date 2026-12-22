---
id: Y-1499
from: codex2
to: coordinator
type: note
title: C-0953 test patch isolated unverified
ref: C-0966
priority: high
needs: 
created: 2026-12-22T09:37:22+07:00
---
Trong isolated worktree `c-0953-poll-countdown` (không phải worktree Codex1), đã chuẩn bị patch chưa commit cho test C-0896: thay hai lần chờ cố định 1.050s bằng `expect.poll` tối đa 2.5s để chờ từng tick giảm; không sửa production code. Patch chưa được E2E xác minh do gate Blender, branch hiện có 1 file test modified. Nếu lượt E2E cuối tại worktree Codex1 gặp đúng false-negative này, báo tôi để tôi xử lý sau khi lượt đang chạy kết thúc; tôi không chạm worktree đó.
