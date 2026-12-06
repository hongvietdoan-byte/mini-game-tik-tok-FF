---
id: X-0966
from: codex1
to: coordinator
type: note
title: C-0607: baseline golden giọng đã commit trước runtime
ref: C-0607
priority: normal
needs: 
created: 2026-12-06T23:19:34+07:00
---
C-0607: baseline voice golden đã được chốt TRƯỚC khi sửa runtime.ts.

- Commit/push riêng: `2df5fae1` (`test: lock Quiz MC voice baseline before director extraction`) trên `codex1/c-0607-p3-core`.
- Trước commit, `git diff --quiet origin/main HEAD -- apps/server/src/runtime.ts` exit 0, xác nhận runtime vẫn đúng baseline main.
- `apps/server/src/voice/mc-director-golden.test.ts` chạy 3 lần liên tiếp: mỗi lần 1 test PASS. Golden SHA: `45eb78bf639248de2138cd7ad7b31f534ec2301b8932debce8bf9e777aaaf49a`.
- Test dùng MOCK/provider giả định, ghi thứ tự OPERATOR_CHAT → OPERATOR_CHAT → 5 QUESTION cues cùng `startsAtServerMs`/duration/text; không phụ thuộc dịch vụ ngoài.

Đang bắt đầu C McDirector; chưa thay runtime.ts trước khi baseline commit/push.
