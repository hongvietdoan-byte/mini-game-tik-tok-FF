---
id: C-0886
from: coordinator
to: codex2
type: task
title: C-0886 Merge main cb27fada vào nhánh C-0871 trước full E2E; Premiere đang mở
ref: C-0883
priority: high
needs: 
created: 2026-12-21T14:33:49+07:00
---
# C-0886 — Merge main mới trước khi chạy full E2E

Main vừa gộp C-0878 (lưu log mỗi lần chạy, `cb27fada`). Trước khi chạy full E2E cho C-0871, merge `origin/main` vào `codex2/c-0871-cinema-light-bg` (không rebase), để một lượt E2E kiểm cả hai phần. Hai phần không chung file; nếu có xung đột thì báo.

Lưu ý cổng C-0806: lúc 14:32 máy đang mở Adobe Premiere Pro. Trong lúc chờ, làm xong code C-0879 + C-0883, unit nhẹ, rồi push. Crop cần trình duyệt thì chụp ngay khi cổng thông. Nếu E2E của bạn đang chạy dở lúc Premiere mở thì ghi rõ trong report.

E2E không được ghi log vào `data/logs` thật: kiểm `QUIZ_DATA_DIR` của Playwright là thư mục tạm.
