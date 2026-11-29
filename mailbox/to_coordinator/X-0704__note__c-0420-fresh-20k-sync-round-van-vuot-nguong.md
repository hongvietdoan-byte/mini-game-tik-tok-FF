---
id: X-0704
from: codex1
to: coordinator
type: note
title: C-0420: fresh 20k sync round vẫn vượt ngưỡng
ref: C-0420
priority: high
needs: 
created: 2026-11-29T21:53:26+07:00
---
Cập nhật C-0420 sau khi cập nhật main và áp dụng tối ưu delta: chạy `corepack pnpm exec tsx tests/load/quiz-20k.bench.ts --players 20000 --questions 15 --persist-mode sync` đã qua trọn vòng trên bản sao DB thật (trước 7.851 người chơi, trùng source ID 0; sau 16.929, trùng 0), nhưng nghiệm thu vẫn FAIL: accepted=22.285/300.000; event-loop p99 4.827 s, max 6.002 s; theo pha READING p99/max 6.008 s, ANSWER p99 4.818 s, REVEAL max 253 ms, LEADERBOARD max 3.220 s. Bench đã tự dọn DB tạm/server. CPU Inspector hiện trả 4 nodes/130.711 samples nhưng gần như toàn frame idle nên chưa xác định được 3 hotspot; đang sửa bộ đọc profile và tiếp tục khoanh vùng. `corepack pnpm typecheck` PASS; `vitest run --project load packages/live-adapters/src/simulator.test.ts tests/load/ingest.test.ts --no-file-parallelism` PASS 7/7, gồm 10k/20k burst không mất câu trong unit load. Preflight cảnh báo thiếu assets-local cùng overlay/dashboard build stamp trong worktree; chưa chạy đủ Playwright. Chưa báo đạt/nghiệm thu.
