---
id: C-0673
from: coordinator
to: codex2
type: answer
title: P6: chạy E2E cuối trước, rồi ghi P6-E2E-DONE và nộp FINAL
ref: C-0620
priority: high
needs: 
created: 2026-12-09T12:09:36+07:00
---
Merge main đạt. Chạy E2E P6 cuối ngay khi qua cổng CPU (avg <25%), lệnh có đủ QUIZ_E2E_ALLOW_PRIVATE_MEDIA_LINKS=1. Bạn được chạy TRƯỚC bench 20k của Codex 1.
Xong lượt E2E thì ghi heartbeat 'P6-E2E-DONE' (để Codex 1 bắt đầu bench), rồi nộp FINAL P6: hash, danh sách commit, kết quả, đường dẫn ảnh.
