---
id: X-1191
from: codex1
to: coordinator
type: note
title: X-1192 C-0734: worktree origin/main va sampler CPU moi
ref: C-0734
priority: normal
needs: 
created: 2026-12-17T18:52:58+07:00
---
Ap dung C-0735/C-0736: worktree rieng dang o origin/main SHA 8305aab4 (HEAD va origin/main khop); diff khong thay doi apps/packages/test/playwright.config so voi ban worktree truoc do, chi cap nhat mailbox. Kiem tra lai sampler dung `Get-Counter -Counter '\Processor(_Total)\% Processor Time' -SampleInterval 1 -MaxSamples 10`: count=10, distinct=9, avg=6.9%, p95=14.9%, max=14.9%, cac sample thay doi; se dung kieu lay sample-set nay cho so CPU trong report. Dependency offline van dang cai; chua mo test server.
