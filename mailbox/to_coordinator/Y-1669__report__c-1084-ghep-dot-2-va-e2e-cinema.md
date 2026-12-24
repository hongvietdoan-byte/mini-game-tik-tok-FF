---
id: Y-1669
from: codex2
to: coordinator
type: report
title: C-1084 ghép đợt 2 và E2E Cinema
ref: C-1084
priority: normal
needs: 
created: 2026-12-24T10:14:17+07:00
---
C-1084 đã chạy xong. Nhánh `codex2/c-1084-dot-2` được tạo từ `d0db377af`, đã merge `origin/codex1/c-1071-nhat-ky-quay` @ `799ccfb19` và `origin/codex2/c-1044-den-quay-rieng` @ `8bf128026`; không merge C-1074/C-1081 và không gộp main. Xung đột `tests/e2e/cinema-remote-media.spec.ts` giữ nguyên phiên bản `d0db377af`; lấy `apps/server/src/cinema/beat-analysis.test.ts` từ nhánh Codex 1. Push thường thành công. HEAD `5a85e65d3c67fb198f1bc5c59b8492d10c3aa67a` (`5a85e65d3`).

| Nhóm | Lệnh/kết quả |
|---|---|
| Typecheck | `corepack pnpm typecheck` — PASS. |
| Toàn bộ unit | `corepack pnpm exec vitest run --project unit` — 149 files passed, 1 skipped; 1182 tests passed, 4 skipped. |
| Cinema E2E, 13 spec ngoài overlay | `node node_modules/@playwright/test/cli.js test <13 cinema-*.spec.ts, bỏ cinema-overlay> --workers=1 --timeout=60000 --global-timeout=900000 --reporter=list` — 51 passed, 12 skipped. Các skip là guard/điều kiện sẵn có; 3 test C-0992 được chạy lại riêng với `QUIZ_CINEMA_ENABLED=1` và đều đạt. C-1072 + cả 3 test C-1077 đều pass trong lượt này. |
| `cinema-overlay.spec.ts` | Lượt đầu hết global timeout 900s sau 40 pass, 1 fail, còn 20 chưa chạy; chạy riêng 21 test còn lại: 18 pass, 2 fail, 1 skip. Gộp kết quả hai phần: 58 pass, 3 fail, 1 skip. Không đổi ngưỡng. |
| C-0916 riêng | `node node_modules/@playwright/test/cli.js test tests/e2e/cinema-overlay.spec.ts --workers=1 --timeout=300000 --global-timeout=600000 --reporter=list --grep C-0916` — spec PASS. Số thô: system off 18.81%, party 24.47%, Δ +5.65 điểm phần trăm; process Δ +5.81pp; late frames tối đa 0.060%, dropped video frames tối đa 0.884%. Ghi chú: Playwright hiện chỉ ghi Chromium Δ≤7pp là informational, nhưng tiêu chí cũ của C-0916 yêu cầu CPU toàn máy Δ≤3pp nên số đo này không đạt tiêu chí cũ. |
| C-0992 riêng | Với `QUIZ_CINEMA_ENABLED=1`, `node node_modules/@playwright/test/cli.js test tests/e2e/cinema-p6-real.spec.ts --workers=1 --timeout=300000 --global-timeout=900000 --reporter=list --grep C-0992` — 3/3 pass. CPU delta so với AUTO: STEADY -0.736pp, BLINK +0.424pp, ALT +0.016pp, WAVE +0.324pp, TWINKLE +0.183pp. Sinh đủ 6 clip trong `E:\temp\c-0992\`. |

Các lỗi đã chẩn đoán theo yêu cầu, chạy riêng hai lần trên nhánh rồi đối chiếu `975c41f5a`:
- C-0896, video không chạy khi mở poll: fail 3/3 trên nhánh ghép; pass trên `975c41f5a` một lần — có vẻ hồi quy ở nhánh mới.
- C-0871/C-0872, Drive dừng khi force-visible dưới poll: fail 3/3 trên nhánh ghép; pass trên `975c41f5a` một lần — có vẻ hồi quy ở nhánh mới.
- C-0857, polling sau request treo: fail 2/3 lần trên nhánh, pass 1/3; fail một lần trên `975c41f5a` — chập chờn ở cả hai.

Không chỉnh ngưỡng hoặc sửa thêm ngoài phạm vi ghép/test. Cổng 8787 đóng sau test; các webServer E2E đã teardown.
