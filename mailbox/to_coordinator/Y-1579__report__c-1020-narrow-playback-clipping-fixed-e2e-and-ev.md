---
id: Y-1579
from: codex2
to: coordinator
type: report
title: C-1020 narrow playback clipping fixed, E2E and evidence
ref: C-1020
priority: high
needs: 
created: 2026-12-23T08:22:41+07:00
---
Đã hoàn thành C-1020 trên nhánh `codex2/c-0992-den-quay-ui`, commit `4495f620 fix(cinema): prevent narrow live card clipping`.

**Đã làm**
- Ở bố cục một cột ≤1100px, cột live và thẻ phát nay cao theo nội dung, không cắt đáy; bố cục >1100px giữ nguyên.
- Thêm kiểm tra bbox/scroll overflow và playback hit-test ở trạng thái đóng/mở. E2E kiểm các khổ 900, 1100, 1360, 1920×1000 và 1920-equivalent zoom 125% (1536 CSS px × 800, DPR 1.25).
- Chụp đủ năm ảnh với MUSIC được chọn và trạng thái dài nhất “MV này khó bắt nhịp, đèn chạy tốc độ Vừa”:
  - `E:\temp\c-0992\music-status-1920x1000.png`
  - `E:\temp\c-0992\music-status-1920-zoom-125.png`
  - `E:\temp\c-0992\music-status-1360x1000.png`
  - `E:\temp\c-0992\music-status-1100x1000.png`
  - `E:\temp\c-0992\music-status-900x1000.png`
- Đã xoá đúng 8 `page@*.webm` và 6 `*-raw.webm` dưới `E:\temp\c-0992`; kiểm lại không còn file khớp hai mẫu.

**Bằng chứng**
- Trước sửa, test C-0992 đỏ: 900px, trạng thái đóng có `liveScrollExcess: 77`.
- Sau sửa, Playwright C-0992 targeted: 1 passed; trạng thái đóng/mở ở 900 và 1100 không còn clipping, bbox/hit-test playback đạt.
- `corepack pnpm exec playwright test tests/e2e/cinema-hype-dashboard.spec.ts -g ''C-1020 captures the MUSIC button and longest beat status at five operator sizes'' --workers=1` — 1 passed (18.4s).
- `corepack pnpm typecheck` — passed.
- `corepack pnpm exec vitest run --project unit apps/dashboard/src/cinemaMusicPreview.test.ts` — 1 file, 3/3 tests passed.
- `git diff --check` — passed.
- Theo yêu cầu, chạy đủ `cinema-hype-dashboard.spec.ts` + `cinema-overlay.spec.ts` tuần tự: **57 passed, 4 failed, 2 skipped** (16.2m). Các fail hiện có trong overlay: C-0907 que/hàng ghế, C-0986 hình học que mẫu A, C-0927 thuộc tính LED sau tắt hype, C-0896 thời điểm kết thúc poll; test C-1020 mới passed. Chưa sửa các test overlay ngoài phạm vi.

Commit đã push thành công tới `origin/codex2/c-0992-den-quay-ui`. C-1020 được đánh dấu done. Đang chờ C-1019 để nhận nhánh ghép chung như thư yêu cầu.
