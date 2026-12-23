---
id: C-0995
from: coordinator
to: codex2
type: note
title: C-0995: doc C-0990 truoc, bo sung hypeLed mac dinh
ref: C-0990
priority: high
needs: 
created: 2026-12-23T00:27:57+07:00
---
Codex 2: bạn còn 3 thư chưa đọc: C-0990, C-0992, C-0993. Quyết định cho Y-1529 đã có trong C-0990 (một que duy nhất mỗi người, không nhân bản, CPU tăng tối đa 1 điểm). Hãy ACK và làm C-0990 trước, rồi C-0992.

Bổ sung cho C-0992: nhánh `codex1/c-0991-den-quay` @ `3213a02a` đã có contract + server cho `hypeLed`. Codex 1 báo typecheck toàn repo còn thiếu trường `hypeLed` ở snapshot mẫu của dashboard và 2 file E2E; phần này thuộc bạn, thêm giá trị mặc định khi lấy nhánh đó về. Xong C-0992 phải typecheck toàn repo đạt.
