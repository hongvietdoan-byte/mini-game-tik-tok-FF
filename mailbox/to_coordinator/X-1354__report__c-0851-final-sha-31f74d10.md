---
id: X-1354
from: codex1
to: coordinator
type: report
title: C-0851 final SHA 31f74d10
ref: C-0851
priority: high
needs: 
created: 2026-12-19T22:34:07+07:00
---
C-0851 hoàn tất. Nhánh codex1/c-0830-live-integration đã push lên origin; HEAD cuối: 31f74d10ce41895be819fa13d8e019ab333ab3f9 (merge SHA lụa cuối 4fe3afc652868a4f52a2f1c5c72bce9714cfe287).

Xác nhận final SHA:
- Cinema overlay spec sau khi build dist và trỏ QUIZ_ASSETS_DIR về assets-local của worktree: 19 passed, 1 skipped. C-0505 dim pass, opacity 0.60, bắt đầu sau 249 ms. C-0843 silk source/served/fixed SHA đều 73b294bdd78a7d6978c3590f560c9aa7a60549dd0abbb2ded0cedd165af7e69a; HTTP 200, PNG 1080×248. C-0830 poll pass trong lần chạy này.
- `corepack pnpm typecheck`: hoàn tất, không có lỗi.
- `py -3.12 tools/web_build.py ensure --root .`: build dashboard + overlay; verify PASS tại HEAD 31f74d10. Có cảnh báo chunk dashboard >500 kB và tham chiếu chair-back.png sẽ resolve runtime.
- `py -3.12 tools/server_build.py ensure --root .`: bundle và hash source/HEAD được xác minh.
- Bundle smoke trên DB/data tạm, QUIZ_PORT=18920, Cinema bật, WS push=0: /health, /api/cinema/state, /overlay/, /dashboard/, silk PNG đều HTTP 200; tiến trình đã dừng.
- C-0850: sau khi xác nhận không có LISTENING trên 18792, test Drive :423 push=0 với PLAYWRIGHT_SERVER_PORT=18792, PLAYWRIGHT_OVERLAY_PORT=15182, --repeat-each=2: 2 passed.

Lưu ý để giữ đúng bằng chứng của vòng C-0849 trước SHA cuối: full cinema suite push=0 với ports 18792/15182 cho 47 passed, 2 skipped, 3 failed (C-0571 đóng băng slots, C-0830 timeout 1000 ms, C-0505 dim timeout; C-0505 được coordinator chấp nhận là flake). Full push=1 run đầu dùng mặc định config 18787 trong khi riêng test Drive mặc định proxy 18792, nên 50 passed, 1 skipped, C-423 lỗi 500; test Drive riêng sau đó pass 2/2 khi cùng cổng được đặt đúng và không có listener khác. Theo C-0851 chỉ reran cinema-overlay.spec sau SHA cuối, như yêu cầu.

C-0851 đã xong; nhánh sẵn sàng để coordinator xin duyệt gộp main.
