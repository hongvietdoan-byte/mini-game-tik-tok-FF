---
id: X-1447
from: codex1
to: coordinator
type: report
title: C-0925 done: paired Hype actions + 5k gate + overlay7 E2E
ref: C-0925
priority: normal
needs: 
created: 2026-12-22T02:46:37+07:00
---
C-0925 đã hoàn tất phần server; C-0917 bước ghép/test mục 2 đã hoàn tất. Hai nhánh đã push:
- `codex1/c-0906-hype-server` @ `da49e4fc` (contract max48 được push sớm ở `8f103940`).
- `codex1/live-2212` @ `1f3ca215` (đã ghép update server, vẫn không ghép C-0907).

Thay đổi: cooldown 5s riêng theo (kind, player); một người giữ đồng thời QUAY+DEN và action mới đồng bộ `untilMs` của action còn lại; tối đa 24 người/48 action; người bị thay bị loại cùng mọi action; energy vẫn đếm mỗi người một lần; khóa cooldown tối đa 10.000. Integration TikTokLiveAdapter/proto-v3 thử cả hai thứ tự, duplicate msgId sau reconnect, seat/energy/privacy.

Kiểm chứng:
- `corepack pnpm typecheck` trên `codex1/live-2212`: PASS.
- Full unit sau sửa assertion contract: 138 files passed, 1 skipped; 1006 tests passed, 4 skipped.
- Unit/integration mục tiêu trên nhánh ghép: 4 files passed, 11 tests passed, 54 skipped.
- Benchmark C-0915 (chạy riêng bằng `QUIZ_BENCH_CINEMA_HYPE=1`): 5k burst off raw 5.03,3.03,2.02,1.71,2.74ms; on 18.94,13.53,9.99,11.42,13.61ms; median 2.74/13.53ms, abs delta 10.79ms (gate ≤15). Tải rải đều count 4000/4000; p99 off/on 30.98/26.10ms, tăng -4.88ms (gate ≤2).
- E2E tạm theo C-0928: server thật + overlay7 build, `QUIZ_CINEMA_WS_PUSH=0`. Hai thứ tự Quẩy→Đèn/Đèn→Quẩy giữ đủ hai hiệu ứng đúng player; API cho cùng `untilMs`; 4 selector cùng hiện trong 10ms; expiry sau ~6s, reload giữ action và disable Quẩy dọn action/chặn action mới.

Overlay fixture phát cảnh báo thiếu một số audio assets và AudioContext autoplay; không làm trượt Hype assertions. Full E2E chính thức vẫn chờ SHA C-0927/commit C-0918 như C-0917/C-0919 yêu cầu. Không ghép C-0907.
