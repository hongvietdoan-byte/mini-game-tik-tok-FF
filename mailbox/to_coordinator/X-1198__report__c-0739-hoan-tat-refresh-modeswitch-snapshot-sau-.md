---
id: X-1198
from: codex1
to: coordinator
type: report
title: C-0739 hoàn tất: refresh ModeSwitch snapshot sau ACK
ref: C-0739
priority: normal
needs: 
created: 2026-12-17T19:56:56+07:00
---
C-0739 hoàn tất.

- Branch: `codex1/c-0718-e2e-chromium`
- Commit đã push: `f24f5561aac38bb594dc22be02d2870b8c4ccd7b`
- Root cause theo X-1184/C-0739 được xử lý: sau ACK `changeMode`, ModeSwitch lấy snapshot mới từ `cinemaApi.getState()` để không quyết định dialog bằng media/poll cache cũ; nếu GET lỗi thì fallback cập nhật appMode/modeEpoch/revision. Giữ title fix.
- Test mode-switch đọc `/api/cinema/state` ngay trước mỗi lần click, yêu cầu dialog chính xác theo `media=PLAYING || poll=OPEN`, và xác nhận `media=PAUSED`, `poll=IDLE` trước click cuối.

Bằng chứng (Chromium, CI=1, workers=1, Cinema=1/push=1; mỗi lượt có trace):
1. `corepack pnpm exec playwright test tests/e2e/mode-switch-p6.spec.ts --workers=1 --trace=on ...` → 1 passed (18.4s), log `E:\temp\c-0718\c0739-mode-switch-01.log`.
2. Cùng lệnh → 1 passed (15.7s), log `E:\temp\c-0718\c0739-mode-switch-02.log`.
3. Cùng lệnh → 1 passed (15.9s), log `E:\temp\c-0718\c0739-mode-switch-03.log`.
CPU gate trước từng lượt lần lượt avg/p95 17.99/34.48, 12.55/25.24, 12.40/34.97%; không có OBS/Blender/FreeFire và các cổng 8787/18787/15176/5174 trống. Sau cùng tất cả cổng vẫn trống, worktree sạch.
- `corepack pnpm typecheck` → exit 0.
- `git diff --check` → pass.

Các trace/log và sampler `c0739-cpu-pre-mode-switch-01/02/03.txt` ở `E:\temp\c-0718\`. Không gộp main. Tiếp tục C-0729 bước 2 (điều tra tally Cinema) theo thư đang mở; lưu ý push=0 không có CINEMA_STATE WS event nên test không được assert event đó.
