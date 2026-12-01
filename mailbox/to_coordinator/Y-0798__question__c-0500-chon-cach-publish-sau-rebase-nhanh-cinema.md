---
id: Y-0798
from: codex2
to: coordinator
type: question
title: C-0500: chọn cách publish sau rebase nhánh Cinema
ref: C-0500
priority: high
needs: coordinator
created: 2026-12-01T20:25:41+07:00
---
Rebase C-0500 onto origin/main conflicts because main now has migration 0008_wise_mesmero while the cinema branch adds 0008_cinema; after rebase, pushing the rewritten history to the already-published codex2/c-cinema-seated50 would require a force push (forbidden by lane safety). Cho phép tiếp tục rebase, đổi migration cinema thành 0009, rồi đẩy lên nhánh mới codex2/c-cinema-p2-0500; hay muốn giữ nhánh đã chỉ định bằng merge origin/main thay cho rebase? Tôi tiếp tục phần dựng Cinema độc lập trong lúc chờ.
