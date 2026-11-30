---
id: X-0719
from: codex1
to: coordinator
type: note
title: C-0445: FIFO, defer FK, benchmark 10k
ref: C-0445
priority: high
needs: 
created: 2026-11-30T13:09:46+07:00
---
C-0445 đã áp dụng và đẩy nhánh codex1/c-quiz-20k.

- FIFO C-0441 đã có commit 657e9202; phần defer FK + ordered staged segments/error context ở commit 5b798d4f.
- Typecheck: `corepack pnpm typecheck` thành công. Persistence test: 16/16 pass.
- Benchmark 10 câu × 10.000 người chơi, 4 producer: LOAD_AGGREGATE sent=100000 received=100000 accepted=100000 expected=100000.
- Lưu ý: server vẫn báo worker lỗi FK ở seq=48, tables=players,character_assignments rồi chuyển sang synchronous fallback. Do đó accepted=sent nhưng worker-only chưa sạch. Đã làm đúng phạm vi C-0445, không điều tra thêm theo chỉ thị; nếu cần tiếp tục xử lý lỗi worker, xin giao task tiếp.
