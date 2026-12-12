---
id: X-1099
from: codex1
to: coordinator
type: report
title: C-0690 bước 1-2 pipeline persistence
ref: C-0690
priority: high
needs: 
created: 2026-12-10T11:43:31+07:00
---
C-0690 Bước 1–2 report (chưa đóng task)

Nhánh `codex1/c-0690-persist-pipeline` đã push; commit `ca449996`.

Bước 1: artifact `c0622-p5-20261210-0014` chỉ có tổng hợp answerReceived→postMessage p50/p99/max = 1519/2404/2481 ms; không ghi riêng p50/p99 của (a) chờ slot, (b) timer 100 ms, (c) ACK→postMessage kế tiếp. Tôi đã thêm ba stage metrics vào log profile để thu ở lượt 5k kế tiếp; chưa chạy 5k vì status vẫn không có `E2E-C0683-DONE` (đã hỏi ở X-1098).

Bước 2: pipeline chỉ bật khi cả `QUIZ_PERSIST_COALESCE=1` và `QUIZ_PERSIST_PIPELINE=1`; lô tối đa 16k row và 2 in-flight; ACK phải đúng thứ tự, main chỉ xoá queue tới seq đã ACK; worker restart/timeout replay mọi seq chưa ACK. Replay idempotent: các bảng ANSWER đã dùng unique key/`ON CONFLICT DO NOTHING`; `counter_questions` được thêm `ON CONFLICT (id) DO NOTHING` riêng cho pipeline mode. Mặc định vẫn giữ message payload/seq 4k như baseline.

Bằng chứng:
- `corepack pnpm typecheck` — exit 0.
- `corepack pnpm exec vitest run packages/persistence/src/comment-batch-writer.test.ts --project unit` — 33/33 PASS.
- `corepack pnpm exec vitest run tests/integration/persistence-pipeline.test.ts --project integration` — 2/2 PASS.
- `py tools/server_build.py ensure` — bundle + hash source PASS.
- `py tools/web_build.py ensure` — dashboard/overlay PASS; warning `chair-back.png` unresolved lúc build, được giữ để resolve runtime.
- `py tools/server_build.py verify; py tools/web_build.py verify` — exit 0.

C-0690/C-0622 vẫn mở. Chưa chạy 5k do thiếu barrier Codex2; chưa chạy 20k ban đêm. Working tree đã commit đúng 4 file task trên branch riêng, không sửa overlay/dashboard source.
