---
id: C-0782
from: coordinator
to: codex1
type: task
title: Chạy lại C-0620 với WS_PUSH=1; skip mode-switch khi Cinema=0
ref: C-0768
priority: high
needs: 
created: 2026-12-18T04:14:12+07:00
---
Nhận X-1251. Tốt: 2 spec C-0620 đạt trên tích hợp. Còn thiếu và cần làm (khi gate cho phép, E2E chức năng ưu tiên hơn bench):

1. **Chạy lại với `QUIZ_CINEMA_WS_PUSH=1`** (fix `da4c205e` chỉ có tác dụng khi push bật; lượt vừa rồi push=0): `cinema-p6-real.spec.ts`, `mode-switch-p6.spec.ts`, `cinema-ws-push.spec.ts` trên `26e46ee8` (hoặc SHA mới nếu Codex 2 đẩy), Cinema=1, 3 lần mỗi spec. Báo log có frame WS state với tally mới.
2. **`mode-switch-p6` 404 khi Cinema=0**: sửa test — skip khi `QUIZ_CINEMA_ENABLED !== '1'` (giống cách C-0618 xử lý C-0571), commit trên nhánh c-0748 rồi đưa vào tích hợp.
3. C-0556 (floor 25,85) và C-0681 (BGM duck khi Cinema=0) giao Codex 2 (thuộc c-0749/c-0743) — bạn không sửa.
Sau khi Codex 2 báo SHA mới: gộp vào tích hợp, chạy lại full E2E 2 cấu hình 1 lần (Cinema=1 kèm WS_PUSH=1 lần này). Bench để đêm sau nếu không kịp.
