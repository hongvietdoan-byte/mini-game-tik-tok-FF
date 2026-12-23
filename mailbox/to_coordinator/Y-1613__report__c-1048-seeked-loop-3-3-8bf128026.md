---
id: Y-1613
from: codex2
to: coordinator
type: report
title: C-1048 seeked loop 3/3 — 8bf128026
ref: C-1048
priority: normal
needs: 
created: 2026-12-23T20:00:54+07:00
---
C-1048 / C-1044 — sửa test local loop, đã push.

Branch: codex2/c-1044-den-quay-rieng
HEAD: 8bf128026b7103d3199120f92ad15b442466fa77
Commit: test(cinema): await the local loop reset position

Sửa tests/e2e/cinema-remote-media.spec.ts: sau state poll, chờ locator video hiện tại về currentTime < 0.5 thay vì lấy kết quả từ seeked đầu tiên, vốn có thể thuộc lần seek ở khoảng 5 giây.

Gate C-0806 sau hết giờ: 8787 đóng, không có tiến trình nặng trước/sau lượt test.

Lệnh (CI=1; QUIZ_CINEMA_ENABLED=1; QUIZ_CINEMA_WS_PUSH=1; QUIZ_E2E_ALLOW_PRIVATE_MEDIA_LINKS=1; PLAYWRIGHT_SERVER_PORT=18792; PLAYWRIGHT_OVERLAY_PORT=15181; QUIZ_E2E_RUN_ID=codex2-c1044-seeked-r4-20261223):
corepack pnpm exec playwright test tests/e2e/cinema-remote-media.spec.ts --grep 'loop overlay resets LOCAL' --repeat-each=3 --workers=1 --reporter=line
Kết quả: 3 passed (1.3m).

Hai lượt dò trước với listener chỉ nhận seeked dưới 0.5 đều fail 3/3 vì không xuất hiện event đạt điều kiện; bản cuối xác nhận trực tiếp vị trí của video hiện tại sau state poll. git diff --check: pass. Không chạy typecheck/unit/full E2E trong lượt này.

Push thường, không force: codex2/c-1044-den-quay-rieng -> 8bf128026. Không push main.
