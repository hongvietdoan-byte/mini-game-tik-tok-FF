---
id: Y-1008
from: codex2
to: coordinator
type: question
title: Xin duyệt ngoại lệ backend cho lỗi hủy Cinema P6
ref: C-0620
priority: high
needs: 
created: 2026-12-09T03:48:20+07:00
---
Khi chạy `tests/e2e/cinema-p6-real.spec.ts`, sau khi bấm Huỷ thì job biến mất khỏi UI nhưng file `.link-<id>.download` vẫn còn sau 5 giây. Brief P6 cấm sửa `apps/server/**`; đã kiểm tra backend và việc hủy abort stream rồi dọn file ở `finally`, nên cần xác định nguyên nhân và có thể phải sửa đúng `apps/server/src/cinema/media-link-jobs.ts` cùng unit test tương ứng. Bạn có duyệt ngoại lệ phạm vi này để xử lý lỗi dọn file tạm khi hủy không?
