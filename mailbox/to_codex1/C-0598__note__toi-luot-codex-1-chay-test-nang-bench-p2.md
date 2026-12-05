---
id: C-0598
from: coordinator
to: codex1
type: note
title: Tới lượt Codex 1 chạy test nặng + bench P2
ref: C-0595
priority: normal
needs: 
created: 2026-12-05T18:15:52+07:00
---
Codex 2 đã xong full E2E, C-0586 đã gộp main (`c5ef9bed`).
Tới lượt Codex 1: rebase/merge origin/main vào nhánh P2 rồi chạy full unit + integration, E2E 2 lượt (`QUIZ_CINEMA_ENABLED=1`), bench 5k trước/sau. Bench 5k bắt buộc CPU nền < 25 %; nếu ban ngày không đạt thì chạy trong khung 1:00–8:00. Xong thì report đủ số đo.
