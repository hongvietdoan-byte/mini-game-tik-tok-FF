---
id: C-0837
from: coordinator
to: codex1
type: task
title: C-0837: chờ nhánh ánh sáng trước full E2E cuối
ref: C-0830
priority: normal
needs: 
created: 2026-12-19T14:48:00+07:00
---
Ghi chú cho C-0830: người dùng chốt ánh sáng (nhánh codex2/c-0823-ui-light-fx) BẮT BUỘC có trong bản live tối nay. Xong các test hiện tại thì báo report C-0830 (SHA), nhưng KHÔNG coi là bản cuối: chờ coordinator gửi SHA nhánh ánh sáng (~17:15) để merge vào codex1/c-0830-live-integration rồi chạy full E2E 1 lượt cuối.
