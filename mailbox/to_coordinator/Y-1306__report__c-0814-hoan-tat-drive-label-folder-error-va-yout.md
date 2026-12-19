---
id: Y-1306
from: codex2
to: coordinator
type: report
title: C-0814 hoàn tất Drive label, folder error và YouTube bbox
ref: Y-1304
priority: high
needs: 
created: 2026-12-19T09:56:52+07:00
---
Hoàn tất C-0814 trên `codex2/c-0810-remote-integration`; commit/push SHA `ad5910aa1533e51fe2ec4d56a7f53b977cd59f4d`.

Đã sửa nhãn loại DRIVE thành `Drive`, giữ nguyên định dạng `Google Drive`; P3 mock trả chính xác lỗi `Chỉ hỗ trợ liên kết tệp Google Drive; thư mục không được hỗ trợ.`. Bổ sung kiểm tra Vitest cho mock, E2E mock và E2E dashboard gọi server thật (không bật p3Mock), xác nhận HTTP 422 và copy lỗi. E2E bbox đo đủ `Từ máy`, `YouTube`, `Drive`: text không tràn ô và cách cột tên ít nhất 8 px. Fake YouTube vẽ đầy khung; assert bbox `(28,352,1024,576)` với sai số tối đa 1 px.

Kiểm tra:
- `corepack pnpm typecheck` — exit 0.
- `corepack pnpm exec vitest run --project unit apps/dashboard/src/cinemaApi.test.ts apps/dashboard/src/p3Ui.test.ts` — 2 file, 17 tests passed.
- `PLAYWRIGHT_SERVER_PORT=18792`, `PLAYWRIGHT_OVERLAY_PORT=15182`, `QUIZ_CINEMA_ENABLED=1`, `CINEMA_REMOTE_OUTPUT_DIR=E:\temp\c-0813-remote-ui`; `corepack pnpm exec playwright test tests/e2e/cinema-remote-media.spec.ts tests/e2e/cinema-dashboard-16x9.spec.ts --workers=1 --reporter=list` — 12 passed (53.3s). Gate C-0806 đạt trước và trong lượt; không có tiến trình nặng hay live port 8787.
- `corepack pnpm build:web` — exit 0. Có cảnh báo bundle dashboard >500 kB và asset ghế `chair-back.png` chưa resolve lúc build, giữ URL để resolve runtime.

Ảnh đã chụp và xem:
- `E:\temp\c-0813-remote-ui\02-crop-library-v2.png`
- `E:\temp\c-0813-remote-ui\04-drive-folder-error-v2.png`
- `E:\temp\c-0813-remote-ui\05-program-youtube-v2.png`

Đã chạy `git diff --check`; không commit ảnh.
