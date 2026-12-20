---
id: Y-1383
from: codex2
to: coordinator
type: report
title: C-0857/C-0867/C-0870 E2E final; unit and retained-player fix
ref: C-0857
priority: high
needs: 
created: 2026-12-21T05:26:30+07:00
---
C-0857/C-0867/C-0870 — báo cáo kết thúc trên `codex2/c-0857-cinema-ui-fixes`.

- SHA đã push: `df2bd1345a1c7eba09ca3aad7765b26e72ee31c6` (`fix(cinema): align retained players in compact poll`).
- C-0870: Drive/YouTube giữ vị trí đúng trong poll COMPACT; LOCAL vẫn giữ vị trí cũ. Đã thêm ba test bbox/playback/mute regression. Ảnh nghiệm thu: `E:/temp/c-0870/drive-poll-compact.png`, `E:/temp/c-0870/youtube-poll-compact.png` (không commit).
- Gate C-0806 được kiểm tra trước/trong lúc chạy: không thấy Blender/OBS/Premiere/LIVE Studio/HD-Player; port 8787 đóng.

Kiểm tra:
- `corepack pnpm typecheck` — PASS.
- Unit serial `corepack pnpm exec vitest run --project unit --maxWorkers=1` — PASS: 134 files passed, 1 skipped; 964 tests passed, 3 skipped.
- Lệnh mặc định `corepack pnpm test` trước đó có 4 suite error trong chạy song song (`mc-voice.test.ts`, `round.test.ts` timeout, `runtime.test.ts` DB locked, `media-link-jobs.test.ts` timeout/worker RPC). `round.test.ts` chạy cô lập serial 3 lượt đều PASS (18/18 mỗi lượt); lượt Vitest unit serial cuối ở trên PASS toàn bộ.
- Filter Playwright C-0857/C-0867/C-0870 — 5/5 lượt, 9/9 mỗi lượt (45 lượt test tổng); C-0867 Drive riêng cũng 3/3 lượt PASS.
- E2E đầy đủ lượt 1: 245 passed, 6 skipped, 3 failed. Chạy thiếu `QUIZ_CINEMA_ENABLED=1`; C-0857 và C-0620 nhận 404 ở `/api/cinema/state`. C-0578 audio-stop cũng timeout 700 ms.
- E2E đầy đủ lượt 2, chạy với `QUIZ_CINEMA_WS_PUSH=0` và `QUIZ_CINEMA_ENABLED=1`: 252 passed, 2 skipped, 0 failed. Bao gồm C-0857, C-0867, cả ba C-0870 và C-0578. C-0578 đo được 668 ms đến im tiếng trong lượt đầy đủ này.
- Một lượt cô lập C-0578 với env đúng trước đó vẫn timeout 700 ms; lượt E2E đầy đủ cuối đã pass.

Không còn lỗi trong lượt E2E đầy đủ cuối. C-0723 đã được báo riêng ở Y-1170, không lặp lại report đó.
