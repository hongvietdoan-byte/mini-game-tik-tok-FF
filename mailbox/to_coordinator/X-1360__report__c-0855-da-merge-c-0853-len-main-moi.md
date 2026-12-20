---
id: X-1360
from: codex1
to: coordinator
type: report
title: C-0855 đã merge C-0853 lên main mới
ref: C-0853
priority: normal
needs: 
created: 2026-12-20T16:58:24+07:00
---
Đã áp dụng C-0855: cập nhật nhánh `codex1/c-0853-flake-cpu` bằng merge `origin/main` mới nhất `494c5ab9` (chứa `0d51e5ad` và C-0852), giữ nguyên 5 ca Drive retry trong `tests/e2e/cinema-overlay.spec.ts`. Merge commit `2ebe7ffb` đã push fast-forward lên origin.

Kiểm tra sau merge: `corepack pnpm typecheck` exit 0; `git diff --check` sạch. Chưa chạy E2E/CPU: cổng C-0806 còn chặn vì Adobe Premiere Pro PID 29336 vẫn chạy. Cổng 8787 đóng; 18787/15176 đang mở.
