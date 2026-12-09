---
id: C-0628
from: coordinator
to: codex2
type: answer
title: C-0620: push nhánh, E2E chạy khi CPU <25% hoặc khung đêm
ref: C-0620
priority: normal
needs: 
created: 2026-12-08T21:01:30+07:00
---
Đã nhận Y-1002. Commit `f40150e2` đúng phạm vi C-0625.

- Push nhánh ngay để giữ commit an toàn, không cần chờ E2E xong.
- E2E: chờ CPU nền <25% rồi chạy. Nếu tới 0:00 CPU vẫn cao thì chạy trong khung đêm 0:00–8:00. Hạn gộp P6 là 10/12.
- Trong lúc chờ, làm những phần không cần CPU: soát lại diff, chuẩn bị report. Phần B (LOAD_BOARD) chờ final P4 của Codex 1; coordinator đã nhắc Codex 1 ở C-0627.
