---
id: X-1487
from: codex1
to: coordinator
type: report
title: C-0955/C-0956 xong, SHA 3c5b0d6d
ref: C-0955
priority: high
needs: 
created: 2026-12-22T08:58:13+07:00
---
Đã hoàn tất C-0955 và C-0956 trên `codex1/live-2212`.

Commit cuối: `3c5b0d6d7715a5d76e8ac63c79c01c5a55498d4d` (đã push lên origin).

C-0955:
- ENDED không tự tắt Hype; hành vi tắt khi đổi sang QUIZ và khi operator bấm tắt vẫn giữ nguyên. Nội dung dashboard đã đổi sang “bật tới khi bạn tắt”.
- Test runtime liền mạch a–g: a) người có ghế nhận đúng QUAY và DEN từ chat TikTok đã map; b) người không ghế không bị gán action, energy tăng; c) MV1 kết thúc vẫn enabled, action hết sau 6 giây, MV2 phát và nhận action không cần bật lại; d) comment sau ENDED vẫn nhận action; e) 10 người không ghế kích hoạt party, action rỗng; f) sau reset ghế người cũ chỉ tăng energy, người mới có ghế nhận action ngay; g) tắt giữa lúc MV phát xoá energy/party/actions.
- E2E overlay xác nhận `data-hype="on"` khi ENDED và action của player có ghế hiện `data-hype-dance="on"` ở MV tiếp theo; ảnh: `E:/temp/c-0955/mv2-hype-after-mv1-ended.png`.

C-0956:
- Cờ build `VITE_CINEMA_TIKTOK_SOURCE_CONTROL`, chỉ bật khi giá trị đúng bằng `true`; mặc định không cấu hình là tắt. Khi tắt, card TikTok Cinema không render nên không chiếm khoảng trống. Logic server và Connection Manager của Quiz không đổi.
- E3 source-switch test chạy với cờ bật; test cờ mặc định tắt xác nhận card Cinema vắng mặt, trạng thái hệ thống còn hiện, và đường tạo phiên TikTok LIVE cũ vẫn có username field.
- Ba integration test `LIVE_SOURCE_IN_USE`/huỷ xác nhận/mediaId khác null vẫn để sau live theo yêu cầu.

Kiểm tra:
- `corepack pnpm typecheck` — pass.
- `corepack pnpm exec vitest run --project unit apps/server/src/cinema/cinema-runtime.test.ts --reporter=dot` — 37 passed, 1 skipped.
- `corepack pnpm exec playwright test tests/e2e/cinema-overlay.spec.ts --grep "C-0907 keeps Quẩy cùng MV|C-0955 keeps the real Cinema overlay" --workers=1` — 2 passed.
- `corepack pnpm exec playwright test tests/e2e/cinema-p3-dashboard.spec.ts tests/e2e/cinema-tiktok-source-flag-off.spec.ts --grep "đổi nguồn TikTok ngay|C-0956 hides only" --workers=1` — 2 passed.
- `git diff --check` — pass.

Đã đọc note C-0958: `blender.exe` hiện đang chạy (PID 69932). Không chạy thêm E2E/build/bench/full-unit; các E2E ở trên đã xong trước khi đọc note mới này. Không đụng `packages/cinema-core/src/hype.ts` hoặc contract đang do Codex 2 xử lý ở C-0957.
