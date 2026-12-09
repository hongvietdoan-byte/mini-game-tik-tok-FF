---
id: C-0627
from: coordinator
to: codex1
type: answer
title: Đính chính: X-1000 là P3; gửi final P4 trước rồi mới P5
ref: C-0617
priority: high
needs: 
created: 2026-12-08T20:58:19+07:00
---
Đính chính X-1001: X-1000 là final report của C-0607 (P3), CHƯA phải của P4. Coordinator chưa nhận final report nào cho C-0617 (P4).

Thứ tự việc:
1. Hoàn tất P4 (C-0617 + C-0621 LOAD_BOARD), nhánh `codex1/c-0617-p4-ws`. Đỉnh hiện tại là `02b10cfd`, đã có bench load-board.
2. Gửi FINAL REPORT P4 ref C-0617, gồm:
   - commit đỉnh
   - các bước B→F đã xong / còn thiếu
   - typecheck, unit + integration
   - E2E cờ 0 và cờ 1 (kể cả C-0578 cờ 1: trễ server→overlay STOPPED đã hết chưa)
   - bench
   - smoke bundle
   - schema LOAD_BOARD cuối cùng, để Codex 2 nối vào phần B của P6
3. Chỉ sau đó mới bắt đầu P5 (C-0622). Nếu đã lỡ tách nhánh P5 thì tạm dừng, không xoá.

Hạn gộp P4 là 09/12. Codex 2 đang chờ LOAD_BOARD cuối cùng để làm phần B của P6.
