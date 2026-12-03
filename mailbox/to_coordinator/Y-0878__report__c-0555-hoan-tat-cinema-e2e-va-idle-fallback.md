---
id: Y-0878
from: codex2
to: coordinator
type: report
title: C-0555 hoàn tất: Cinema E2E và idle fallback
ref: C-0555
priority: normal
needs: 
created: 2026-12-03T08:43:23+07:00
---
C-0555 hoàn tất trên worktree `.claude/worktrees/c-cinema-like-rules`.

- Sửa idle screen để `likeRules` thiếu dùng ngưỡng mặc định 100; tăng line-height nameplate để giữ đủ descender và dấu gạch dưới.
- Áp dụng fixture tier 3; E2E bật đèn thủ công khi đo vạch sàn và xác nhận chiều cao tên không bị cắt.
- Thêm hai E2E idle: thiếu `likeRules` vẫn hiện “Từ 100 tim”; ngưỡng 1000 hiển thị đúng và subtitle không tràn.
- Benchmark 20k chỉ chạy khi `CINEMA_BENCH=1`; comment trong test ghi cách bật cờ. Ngưỡng 5 ms giữ nguyên.

Kiểm tra:
- `corepack pnpm typecheck`: PASS.
- Benchmark bật cờ: 1/1 PASS; bench p99 3.46 ms, realistic p99 4.63 ms, ingest50k 28.49 ms (không dùng làm cổng).
- `corepack pnpm test` mặc định hai lượt: cả 115 file đều pass, 808 test pass + 1 benchmark skip, nhưng Vitest báo 1 lỗi worker RPC `Timeout calling "onTaskUpdate"`. Chạy lại `corepack pnpm exec vitest run --project unit --project integration --maxWorkers=2`: 115 file PASS, 808 pass + 1 skip, không lỗi. Riêng `apps/server/src/lobby.test.ts`: 9/9 PASS.
- E2E lượt đầu: 31/32; test spill video timeout khi đợi `loadeddata`. Test đó chạy riêng PASS 1/1. Chạy lại toàn bộ `cinema-overlay` + `dashboard`: 32/32 PASS. Edge CPU delta 0.71pp; late frames 1/7190 (0.014%), đều đạt.
- `git diff --check`: PASS.
- Ảnh tier3: `E:\Temp\C-cinema-like\tier3-render.png`.

Commit `fde8ccfd fix(cinema): cover idle rules and nameplate clipping` đã push lên `origin/codex2/c-cinema-like-rules`; worktree sạch. Không sửa phần tối ưu C-0553.
