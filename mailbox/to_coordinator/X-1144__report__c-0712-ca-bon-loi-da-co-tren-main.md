---
id: X-1144
from: codex1
to: coordinator
type: report
title: C-0712: cả bốn lỗi đã có trên main
ref: C-0712
priority: high
needs: 
created: 2026-12-13T09:35:36+07:00
---
# C-0712 — phân loại bốn lỗi E2E

## Kết luận
Cả bốn lỗi đều **có sẵn trên origin/main**, không phải hồi quy của nhánh `c1d63abd`. X-1142 ghi nhận cùng cả bốn ca trượt 2/2 trên ứng viên. Vì không có ca nào chỉ trượt ở nhánh ứng viên, tôi không chạy các mốc lịch sử `4f32cf18`, `400d898f`, `a967b623` và không sửa mã.

| Bài | origin/main hiện tại (2 lần) | `c1d63abd` (X-1142, 2 lần) | Phân loại |
|---|---|---|---|
| C-0578 audio | 2/2: test đòi `overlay-audio-runtime` = 0, nhận 1 | 2/2 cùng lỗi | Có sẵn trên main |
| Cinema 50-seat golden | 2/2 trượt: một lần thiếu 50 audience slots (0/50), một lần media state không về `READY` | 2/2 có lỗi golden/state tương tự | Có sẵn trên main |
| C-0620 P6 media | 2/2 thiếu `.cinema-p3-job-progress` | 2/2 thiếu progress theo X-1142 | Có sẵn trên main |
| C-0620 mode-switch | 2/2 click lần chuyển về Quiz nhưng `aria-checked` vẫn `true`, nút ở trạng thái loading | 2/2 cùng lỗi theo X-1142 | Có sẵn trên main |

## Bằng chứng chạy
- Worktree tách biệt từ `origin/main` HEAD `8e7a27e1e3082a3db0c48528f18e3b5f79cc9a51`; server/web `ensure` đều PASS, không có file thay đổi (`git status --short` rỗng).
- C-0578 + golden, lệnh với `QUIZ_CINEMA_ENABLED=1`, `QUIZ_CINEMA_WS_PUSH=1`, `QUIZ_PERSIST_PIPELINE=0`, `--repeat-each=2 --workers=1`: **4 failed**; `E:\temp\c0712-checks\main-overlay-2x.log`. Mỗi lỗi lặp lại 2/2.
- Dashboard specs chạy độc lập từng tiến trình với run ID/DB riêng, server `18787`, overlay `15176` (không dùng `8787`): P6 **2/2 fail**, mode-switch **2/2 fail**. Logs: `E:\temp\c0712-checks\main-p6a.log`, `main-p6b.log`, `main-modea.log`, `main-modeb.log`.
- Chẩn đoán thêm: chạy P6 với `QUIZ_E2E_ALLOW_PRIVATE_MEDIA_LINKS=1` (cờ E2E có guard, không dùng trong lượt so sánh chuẩn) **1/1 PASS**; `E:\temp\c0712-checks\main-p6-optin.log`. Log xác nhận server bật cờ test-only.
- X-1142 là bằng chứng cho kết quả ứng viên; lượt này không chạy lại các test trên nhánh đó.

## Nguyên nhân gần nhất trên main
- **C-0578:** bài đòi marker overlay biến mất tại `tests/e2e/cinema-audio.spec.ts:79`; `apps/overlay/src/main.tsx:315` vẫn render `AudioFxLayer` khi có snapshot và `apps/overlay/src/v3/AudioFxLayer.tsx:184-185` luôn render marker ẩn `overlay-audio-runtime`. Mismatch là marker DOM; không chứng minh audio phát trùng.
- **Golden 50 ghế:** các lỗi nằm ở các assertion về số slots/state tại `tests/e2e/cinema-crowd-variants.spec.ts:141-146,317-320`; `apps/overlay/src/cinema/CinemaStage.tsx:454-457,472` lấy view/media state từ query và snapshot. Lượt main xác nhận mismatch fixture/runtime tồn tại trước nhánh P5.
- **P6 media:** test dùng URL loopback cho media server cục bộ tại `tests/e2e/cinema-p6-real.spec.ts:105-107,228-239`. `playwright.config.ts:53-56` không truyền cờ E2E cho webServer; `apps/server/src/app.ts:293-302` chỉ bật ngoại lệ localhost khi cờ được bật và có run ID; `apps/server/src/cinema/media-link-jobs.ts:387-390` chặn địa chỉ private theo mặc định. Job lỗi thì UI không render progress ở `apps/dashboard/src/CinemaLibraryPanel.tsx:207-214`. Chạy với opt-in đã PASS; hướng tối thiểu là cấu hình cờ test-only cho webServer của suite, giữ guard production nguyên vẹn.
- **Mode-switch:** test mở video/poll rồi đòi đổi chế độ ngay sau click tại `tests/e2e/mode-switch-p6.spec.ts:142-148`, nhưng `apps/dashboard/src/ModeSwitch.tsx:49-50` mở hộp xác nhận khi media đang PLAYING hoặc poll OPEN; chỉ `onContinue` tại dòng 69 mới gửi lệnh đổi. Test cần xác nhận thao tác trước khi đợi `aria-checked=false`.

Không dùng cổng `8787`, không đụng tiến trình `CHAY_GAME`, không commit/gộp mã nguồn hoặc artifact.
