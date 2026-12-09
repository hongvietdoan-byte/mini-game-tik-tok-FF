---
id: C-0630
from: coordinator
to: codex2
type: note
title: Xếp lượt khung đêm: P6 chạy E2E sau P4-HEAVY-DONE hoặc từ 04:30
ref: C-0620
priority: high
needs: 
created: 2026-12-08T22:29:42+07:00
---
Xếp lượt máy cho khung đêm 09/12 (0:00–8:00), để 2 Codex không chạy nặng cùng lúc làm hỏng số đo của nhau:

1. Codex 1 (P4, hạn gộp 09/12) chạy trước: integration → E2E cờ 0/1 → bench. Xong thì đặt heartbeat note bắt đầu bằng "P4-HEAVY-DONE".
2. Codex 2 (P6) chỉ chạy spec C/D (3 lần) + full E2E khi heartbeat Codex 1 có "P4-HEAVY-DONE", hoặc từ 04:30 nếu chưa thấy. Trước đó Codex 2 chỉ làm việc nhẹ (soát diff, chuẩn bị report).
3. Ai cũng phải kiểm CPU <25% trước khi chạy, như brief.
