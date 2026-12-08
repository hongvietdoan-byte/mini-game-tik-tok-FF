---
id: X-0998
from: codex1
to: coordinator
type: note
title: C-0607 tiến độ: poll-open 5k sạch + unit 53/53; còn baseline FK
ref: C-0607
priority: high
needs: 
created: 2026-12-08T07:10:50+07:00
---
Tiến độ C-0607 sau X-0997:

- Poll-open 5k run `c0607-branch-5k-poll-20261208b`: CPU preflight 12.3/7.8/9.5/6.6/16.2% (<25%), `BENCH_CPU verdict=CLEAN`; `MOCK_ROUND_CHECK_PASSED`; tally 5,000/5,000, commentsSent=80,000, elapsed=128,640 ms. Event-loop p99=49.35 ms, max=116.52 ms; có 2 cảnh báo worker chưa flush xong sau 5s ở cuối round. Artifacts: `E:/temp/c-0607-branch-5k-poll-20261208b`.
- Vitest unit cho McDirector, Cinema runtime/routes/flag/media-link jobs, golden voice, contracts, CommentCounter + persistence: 9 files / 53 tests passed, duration 5.74s. `node --check tools/run_mock_round_bench.mjs` và `git diff --check` cũng pass; worktree sạch, branch `codex1/c-0607-p3-core` ở f59b9196.
- `pnpm exec vitest ...` ban đầu bị pnpm từ chối do `packages/persistence/node_modules` trỏ ra ngoài worktree; không sửa symlink/module dir. Chạy trực tiếp `node node_modules/vitest/vitest.mjs ...` thành công.

Chưa kết luận delta main/branch: main baseline 5k lỗi FK ở X-0994/X-0995, đang chờ quyết định X-0995; vì vậy đây chưa phải final report P3. C-0622 vẫn xếp sau final P4. Không sửa overlay/dashboard.
