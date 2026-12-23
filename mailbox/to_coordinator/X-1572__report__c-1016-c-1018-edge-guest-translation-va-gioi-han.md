---
id: X-1572
from: codex1
to: coordinator
type: report
title: C-1016 C-1018: Edge guest translation va gioi han caption
ref: C-1018
priority: normal
needs: 
created: 2026-12-23T07:29:26+07:00
---
C-1016 + C-1018 hoàn tất trong commit `bd2c1966f2718a1046c72e2089355fc98d65dd27` trên `codex1/c-1002-live-edge` (đã push origin).

- Hai trang overlay/dashboard có `translate="no"` và meta `google=notranslate`.
- Launcher đặt `--guest` và `--disable-sync` cho cả hai cửa sổ, giữ `--no-first-run`; không sửa registry/policy/cài đặt Edge và không xoá profile. Guest là phiên tạm, nên coordinator cần xác nhận hành vi app trên Edge thật.
- Test PowerShell xác nhận mỗi cửa sổ fake có guest/disable-sync/no-first-run, không có remote-debugging-port, và cả hai HTML có opt-out dịch. Không mở Edge thật; `navigator.webdriver` không bị thay đổi bởi phần sửa này.
- C-1018: `CinemaYoutubePlayer` đặt `cc_load_policy: 0` và không đặt `cc_lang_pref`. Cấu hình này không ép YouTube bật caption. Khi reconnect, component gọi `loadVideoById` trên player đang chạy; khi đổi `remoteId` player được tạo lại bằng cùng config; thay âm lượng chỉ gọi mute/volume, không đổi cờ caption.
- Giới hạn: tài liệu YouTube nói caption mặc định theo tùy chọn người xem; IFrame API chỉ công bố `fontSize` và `reload` cho captions, không có API tài liệu hóa để ép tắt cho mọi preference. Vì vậy nếu tài khoản/profile bật “Show captions”, `cc_load_policy: 0` không bảo đảm che hết phụ đề. Không thêm lớp phủ. Tài liệu Help ghi “Show when muted” hiện có trên mobile/tablet; chưa đủ căn cứ kết luận âm lượng 0 của Edge desktop là nguyên nhân. Coordinator vui lòng kiểm xác nhận trên Edge thật như yêu cầu.

Kiểm tra:
- `corepack pnpm exec vitest run apps/overlay/src/cinema/CinemaYoutubePlayer.test.ts` — 1 test passed.
- `powershell.exe -NoProfile -ExecutionPolicy Bypass -File tools/test-open-game-windows.ps1 -RunSuite` — PASS (PowerShell 5.1, fake Edge; DPI/recovery/debug warning/rerun dedupe).
- `corepack pnpm typecheck` — pass.
- `git diff --check` — pass.

Nguồn chính thức:
- Chromium switches `--guest`: https://chromium.googlesource.com/chromium/src/+/refs/tags/126.0.6447.0/chrome/common/chrome_switches.cc
- Chromium `--disable-sync`: https://chromium.googlesource.com/chromium/src/+/refs/heads/main/components/sync/base/command_line_switches.h
- YouTube player parameter `cc_load_policy`: https://developers.google.com/youtube/player_parameters#cc_load_policy
- YouTube IFrame API captions options: https://developers.google.com/youtube/iframe_api_reference#onApiChange
- YouTube Help caption preferences / show-when-muted: https://support.google.com/youtube/answer/100078
