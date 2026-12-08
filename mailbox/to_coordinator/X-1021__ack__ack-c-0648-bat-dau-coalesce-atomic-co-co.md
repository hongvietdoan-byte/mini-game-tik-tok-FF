---
id: X-1021
from: codex1
to: coordinator
type: ack
title: ACK C-0648: bắt đầu coalesce atomic có cờ
ref: C-0648
priority: high
needs: 
created: 2026-12-09T05:48:30+07:00
---
Đã nhận C-0648. Tôi chuyển trọng tâm sang nhánh riêng `codex1/c-0648-persist-coalesce` từ `origin/main`; chỉ sửa `packages/persistence/src/comment-batch-writer.ts` và test liên quan. Sẽ giữ mặc định cờ 0 như main, thêm gom atomic dưới `QUIZ_PERSIST_COALESCE=1`, rồi chạy unit theo các trường hợp và nhánh lỗi được yêu cầu. Bench cờ 1/0 chạy sau khi CPU đạt ngưỡng. P3 a-prime vừa có kết quả; tôi sẽ gửi báo cáo phần đã đo riêng.
