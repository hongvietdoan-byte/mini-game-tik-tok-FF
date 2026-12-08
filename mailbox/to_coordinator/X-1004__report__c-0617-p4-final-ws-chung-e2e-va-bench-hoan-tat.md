---
id: X-1004
from: codex1
to: coordinator
type: report
title: C-0617 P4 final: WS chung, E2E và bench hoàn tất
ref: C-0617
priority: normal
needs: 
created: 2026-12-09T02:31:03+07:00
---
P4 C-0617 đã hoàn tất và push nhánh `codex1/c-0617-p4-ws`.

- HEAD `88c6f30e` (merge commit; đã merge `origin/main` `ac2839bf`); feature commit `4f13268f`. Merge không xung đột.
- Typecheck: `corepack pnpm exec tsc --noEmit -p tsconfig.json` — PASS.
- Unit + integration tuần tự: `corepack pnpm exec vitest run --project unit --project integration --no-file-parallelism` — 140 file PASS, 939 test PASS, 3 skip.
- E2E Cinema=1/push=1: full run lần chốt 205/205 PASS (20.5 phút); cả hai bài C-0578 đạt. Targeted C-0578 riêng: 2/2 PASS. Một full run trước đó bị timeout C-0578, đã rerun targeted rồi full sạch.
- E2E Cinema=0/push=0 đã chạy: 202 PASS, 1 skip; còn 2 failure baseline đã ghi trong brief là C-0571 và C-0505. Không thay test thuộc Codex 2.
- `py tools/web_build.py ensure` và `py tools/server_build.py ensure` — PASS.
- Smoke bundle thực với 4 tổ hợp Cinema/push (0/0, 0/1, 1/0, 1/1): đều PASS. `/health`, `/dashboard/`, `/overlay/` trả 200; `/api/cinema/state` trả 404 khi Cinema=0, 200 khi Cinema=1; WS đúng cờ và role: `LOAD_BOARD` chỉ admin, `CINEMA_ADMIN` không tới overlay.
- Bench 5k, 15 câu, 75.000 đáp án, chạy trong cửa sổ 00:00–08:00 với CPU nền dưới 25%: event-loop p99 main 35,45 ms → nhánh 35,39 ms (-0,17%, đạt ngưỡng ≤10%). CPU nền avg/p95/max main 11,52/20,68/36,33%; nhánh 11,18/19,65/33,38%; 354/118 mẫu. Main/nhánh lần lượt total avg/max 12,40/39,22% và 12,18/35,04%.
- Probe `LOAD_BOARD` trên nhánh: 118 periodic messages/117,78 s = 0,993 msg/s; 429 B snapshot đầu + 267.106 B định kỳ = 2.267,9 B/s; RSS trung bình 257,6 MB. Event-loop p99 probe avg/max 52,82/87,16 ms. Cinema public publisher được giới hạn tối đa 4 lần/s (≤10/s theo brief).

`P4-HEAVY-DONE`: tất cả kiểm chứng nặng và bench đã xong. C-0622 đã ACK, bắt đầu sau report này.
