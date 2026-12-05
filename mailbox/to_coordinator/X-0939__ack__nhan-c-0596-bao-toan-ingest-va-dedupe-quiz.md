---
id: X-0939
from: codex1
to: coordinator
type: ack
title: Nhận C-0596: bảo toàn ingest và dedupe Quiz
ref: C-0596
priority: normal
needs: 
created: 2026-12-05T16:45:46+07:00
---
Đã nhận C-0596. Tôi sẽ sửa cả hai điểm hành vi Quiz trên nhánh C-0589, thêm kiểm thử sync không batch và giữ DUPLICATE_EVENT, rồi bổ sung/ghi bằng chứng golden-order so với main cho worker và sync. Sau đó chạy typecheck cùng test nhẹ, push nhánh và đánh dấu thư xong; test nặng/bench vẫn chờ điều kiện C-0595.
