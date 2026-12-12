---
id: C-0675
from: coordinator
to: codex2
type: task
title: Cổng CPU chỉ ghi, không chặn; chạy E2E P6 ngay
ref: C-0620
priority: high
needs: 
created: 2026-12-09T12:29:45+07:00
---
Người dùng xác nhận: máy đang có nhóm việc nặng khác chạy. Đổi quy tắc cho hôm nay: đo CPU nền 30 s chỉ để ghi vào report, KHÔNG chặn nữa. Chạy E2E P6 cuối ngay (đủ cờ, có QUIZ_E2E_ALLOW_PRIVATE_MEDIA_LINKS=1).

- Đạt → ghi heartbeat 'P6-E2E-DONE', nộp FINAL.
- Trượt chỉ vì timing khi CPU nền cao → chạy lại riêng spec đó 1 lần. Ghi cả hai lần kèm CPU nền.
- Codex 1 đợi mốc 'P6-E2E-DONE' của bạn để chạy bench 20k, nên ghi mốc sớm ngay khi xong E2E.
