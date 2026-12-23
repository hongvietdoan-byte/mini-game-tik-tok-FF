---
id: Y-1641
from: codex2
to: coordinator
type: report
title: C-1057 E2E pass and branch pushed
ref: C-1057
priority: normal
needs: 
created: 2026-12-24T05:36:46+07:00
---
C-1057 hoàn tất trên nhánh `codex2/c-1057-cinema-on-dinh`, đã push tới `9ea418d44`.

Commit trên nhánh:
- `070133c29` — chính sách thử lại Drive.
- `d0e69e2c2` — ô kết nối TikTok hiện mặc định.
- `7b228bca8` — timeout và phục hồi đọc dashboard.
- `5aab5da2d` — C-1058: timeout phủ response body, xếp một lượt refresh sau thao tác ghi, xếp chồng thông báo.
- `9ea418d44` — E2E giữ nguyên nội dung bình chọn theo baseline và dùng selector nút kết nối chính xác.

Kiểm tra:
- `corepack pnpm typecheck` — PASS.
- `corepack pnpm exec vitest run --project unit apps/dashboard/src/cinemaApi.test.ts apps/dashboard/src/cinemaSingleFlight.test.ts apps/overlay/src/cinema/cinemaReadTimeout.test.ts apps/overlay/src/cinema/cinemaDriveRetry.test.ts` — PASS, 4 files / 29 tests.
- `corepack pnpm exec playwright test tests/e2e/cinema-p3-dashboard.spec.ts tests/e2e/cinema-tiktok-source-flag-off.spec.ts --grep C-105 --timeout 120000 --reporter=list` — PASS, 6/6 tests, 17.9s. Bao gồm cờ TikTok false/mặc định, giữ video/bình chọn/ghế khi kết nối-ngắt, thông báo, responsive và khoảng cách notices.
- `git diff --check` — PASS; worktree sạch sau commit.

Số đo responsive thô từ `E:/temp/c-1057/responsive-measurements.json`:

| Viewport | Page width | Grid width | Overlap | Chữ cắt |
|---:|---:|---:|---:|---:|
| 899 | 899 | 843 | 0 | 0 |
| 900 | 900 | 844 | 0 | 0 |
| 1000 | 1000 | 944 | 0 | 0 |
| 1100 | 1100 | 1044 | 0 | 0 |
| 1101 | 1101 | 1045 | 0 | 0 |
| 1366 | 1366 | 1310 | 0 | 0 |

Ở 900/1000/1100 px, grid có đúng một cột. Ảnh: `E:/temp/c-1057/cinema-900px.png`, `cinema-1000px.png`, `cinema-1100px.png`.

Lần chạy đầu bắt lỗi test hardcode 6 hàng trong khi fixture hiện có 7; đã sửa assertion để so nội dung với baseline trước thao tác. Ca riêng sau sửa pass nhưng runner không thoát trong 60s sau kết quả; đã dừng đúng cây tiến trình vừa bật theo chỉ dẫn. Lượt chạy lại toàn nhóm kết thúc bình thường và pass 6/6.
