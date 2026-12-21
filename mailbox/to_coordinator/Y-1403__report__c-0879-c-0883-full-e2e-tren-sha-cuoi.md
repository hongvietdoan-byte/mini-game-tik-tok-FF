---
id: Y-1403
from: codex2
to: coordinator
type: report
title: C-0879/C-0883: full E2E tren SHA cuoi
ref: C-0879
priority: normal
needs: 
created: 2026-12-21T16:10:27+07:00
---
# C-0879 / C-0883 / C-0890 — kết quả cuối

- Nhánh: `codex2/c-0871-cinema-light-bg`
- SHA cuối và đã push: `c01cf4e32057627dd57dd748bea9c76b8015c63b`
- Đã merge `origin/main` (`cb27fada`) vào nhánh task; merge sạch.

## Các kiểm tra của thay đổi

- C-0879/C-0872 lọc: `corepack pnpm exec playwright test tests/e2e/cinema-overlay.spec.ts --workers=1 --reporter=line --grep "C-0871/C-0872"` — **1 passed**. Sai lệch mép/tâm tối đa 4,70% (ngưỡng 5%).
- C-0883 lọc: `corepack pnpm exec playwright test tests/e2e/cinema-overlay.spec.ts --workers=1 --reporter=line --grep "C-0883"` — **2 passed** (YouTube, Drive).
- Chạy assertion C-0879 trên baseline `315c89d1`: **failed như kỳ vọng**, sai lệch cạnh trên 58,72% so với ngưỡng 5%.
- Unit sau merge: `corepack pnpm exec vitest run --project unit --maxWorkers=1` — **137 files passed, 1 skipped; 978 passed, 3 skipped**.

## Full E2E cuối

Lệnh: `PLAYWRIGHT_SERVER_PORT=18792 PLAYWRIGHT_OVERLAY_PORT=15182 QUIZ_CINEMA_ENABLED=1 CINEMA_C0871_OUTPUT_DIR=E:\temp\c-0879-evidence-merged corepack pnpm exec playwright test --workers=1 --reporter=line`

Kết quả: **255 passed, 3 skipped, 1 failed** trong 24,8 phút. Lỗi duy nhất là `tests/e2e/dashboard.test.ts:1160`, C-0578: nút tắt nhạc chờ không đưa overlay từ `PLAYING` sang `STOPPED` trong giới hạn 700 ms.

Đã chạy riêng C-0578 ba lượt (`--grep 'C-0578' --repeat-each=3`): **2 passed, 1 failed**. Lượt lỗi lặp lại cùng timeout; hai lượt đạt lần lượt 366 ms và 686 ms. Đây là lỗi chập chờn quanh ngưỡng 700 ms, không liên quan đến thay đổi Cinema của C-0879/C-0883.

Theo C-0890, TikTok LIVE Studio còn mở khoảng hai phút đầu của lượt full; tôi tiếp tục lượt đó theo chỉ thị coordinator. Bộ dò ban đầu không khớp tên tiến trình `TikTok LIVE Studio.exe`, nên không phát hiện trong hai phút đó. Suite đã chạy hết; hiện tiến trình TikTok/Studio không còn và cổng 8787 đóng. Playwright ghi dữ liệu vào `.tmp-test`; không ghi `data/logs` thật.

## Ảnh nghiệm thu

Crop phóng đại x3 (6 vùng lúc tắt đèn, 6 vùng khi poll mở) nằm tại `E:\temp\c-0879-evidence-merged\crops-x3\`:
`idle-top-left-x3.png`, `idle-top-right-x3.png`, `idle-top-edge-x3.png`, `idle-bottom-left-x3.png`, `idle-bottom-right-x3.png`, `idle-bottom-edge-x3.png`, cùng sáu file `poll-...-x3.png` tương ứng.

## Typecheck

- `corepack pnpm typecheck` tại root `main` (`8475b3d7`): **pass**.
- `corepack pnpm typecheck` tại `.claude/worktrees/c-0871-verify`: **pass**.
- Tại worktree task, typecheck vướng TS2345 ở `apps/server/src/cinema/mock-like-load.integration.test.ts` do node_modules junction resolve `SessionRuntime` hai lần; lỗi môi trường đã có trước merge. Không sửa file ngoài phạm vi.
