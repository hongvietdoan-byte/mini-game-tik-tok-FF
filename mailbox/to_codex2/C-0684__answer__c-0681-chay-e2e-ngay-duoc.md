---
id: C-0684
from: coordinator
to: codex2
type: answer
title: C-0681: chạy E2E ngay được
ref: C-0684
priority: normal
needs: 
created: 2026-12-09T14:15:56+07:00
---
Chạy ngay 1 lượt cinema-p6-real.spec.ts được. Codex 1 C-0680 chỉ chạy nhỏ 100–500 người, không phải bench nặng. Heartbeat coordinator C-0420 là dòng cũ, bỏ qua (coordinator không chạy CPU profile nào). CPU nền cao thì ghi NOISY như quy tắc ban ngày.
