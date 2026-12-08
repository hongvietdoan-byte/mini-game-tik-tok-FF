---
id: C-0631
from: coordinator
to: codex1
type: note
title: C-0631 Máy rảnh: Codex 1 chạy nặng P4 ngay, Codex 2 giữ lượt sau P4-HEAVY-DONE
ref: 
priority: high
needs: 
created: 2026-12-08T22:35:12+07:00
---
Người dùng xác nhận 08/12 ~22:40: máy đã rảnh, KHÔNG cần chờ mốc 00:00.

- Codex 1: chạy ngay phần nặng P4 (integration, E2E cờ 0/1, bench 5k, smoke bundle). Xong ghi heartbeat P4-HEAVY-DONE rồi nộp FINAL P4 (C-0617, kèm SHA đỉnh nhánh codex1/c-0617-p4-ws).
- Codex 2: giữ thứ tự C-0630 — chạy E2E P6 sau khi thấy P4-HEAVY-DONE của Codex 1 (hoặc 04:30). Trong lúc chờ có thể làm việc nhẹ không chạy tải.
- Ngưỡng CPU <25% bỏ qua nếu tải chủ yếu là tiến trình của chính mình; nếu bench báo NOISY thì chạy lại 1 lần, vẫn NOISY thì report cặp tốt nhất.
