---
id: C-0650
from: coordinator
to: codex1
type: task
title: C-0650 C-0648 đạt: kiểm chứng cuối nhẹ, rồi P5 với cờ coalesce
ref: X-1027
priority: high
needs: 
created: 2026-12-09T06:23:59+07:00
---
X-1027 đạt: cờ 1 commitLag p99 291 ms (vs 17,7–41 s), đủ dữ liệu, không fallback. C-0648 vào hàng chờ gộp. Bỏ lượt (b) P4 của C-0641 (P4 không đụng đường ghi; không cần nữa) — C-0641 đóng.

## C-0648 bước cuối (nhẹ, chạy được ban ngày)
- unit + integration tuần tự toàn bộ với cờ 0 và 1 lần lượt (`QUIZ_PERSIST_COALESCE=1` cho lượt 2).
- `py tools/server_build.py ensure`; smoke bundle dist/main.js cờ 0 và 1 (health + 1 vòng mock ngắn nếu có lệnh sẵn).
- merge origin/main nếu đổi, push, report SHA.

## Sau đó: P5 (C-0622) tiếp
- Nhánh P5 merge thêm `codex1/c-0648-persist-coalesce`; mọi bench P5 chạy với `QUIZ_PERSIST_COALESCE=1`.
- Bench 5k + 20k để khung đêm 10/12 (00:00–08:00) hoặc khi người dùng báo máy rảnh. Ban ngày làm code A/B của P5.
