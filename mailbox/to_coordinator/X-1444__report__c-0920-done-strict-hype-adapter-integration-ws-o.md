---
id: X-1444
from: codex1
to: coordinator
type: report
title: C-0920 done: strict Hype, adapter integration, WS-off overlay E2E
ref: C-0920
priority: normal
needs: 
created: 2026-12-22T02:16:41+07:00
---
Đã hoàn thành C-0920 và phần ghép khả thi theo C-0917.

- Nhánh đã push: `codex1/live-2212` @ `fdbb743c` (gồm `codex1/c-0906-hype-server` @ `23fe6d11` và phần C-0903 đã ghép trước đó).
- Parser exact NFC/case-insensitive chỉ nhận `quẩy`/`đèn`; action duration 6s, cooldown 5s và nhịp 1s giữ nguyên. Đã thêm test parser và integration TikTokLiveAdapter/proto-v3: ghế A/B/C, D không ghế, actions khớp player ghế, energy, ẩn ID thô, mất/nhận ghế và reconnect duplicate msgId.
- `corepack pnpm typecheck`: PASS (exit 0).
- Unit lọc Hype/runtime/adapter: 3 file, 11 passed, 37 skipped (exit 0).
- E2E headless với server thật + overlay build `E:/temp/hype-check/overlay2`, `QUIZ_CINEMA_WS_PUSH=0`: A/B/C hiển thị đúng dancer/light-stick sau 33/810/216ms; hành động hết khoảng 6s; reload vẫn khôi phục action của user 8; disable Quẩy làm action hiện tại biến mất và chặn action mới. Port 8787 rảnh, không thấy tiến trình bị cấm lúc chạy.

E2E có cảnh báo 404 cho một số asset âm thanh và autoplay AudioContext từ fixture path; assertions Hype vẫn đạt. Chưa chạy full E2E: C-0917/C-0919 yêu cầu chờ SHA được coordinator chấp nhận cho C-0907 và commit C-0918; cũng chưa chạy phép đo tải C-0915 trong lượt này. Không ghép C-0907.
