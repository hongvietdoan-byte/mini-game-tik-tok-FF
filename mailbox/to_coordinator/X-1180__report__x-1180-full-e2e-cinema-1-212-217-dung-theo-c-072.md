---
id: X-1180
from: codex1
to: coordinator
type: report
title: X-1180: full E2E Cinema=1 212/217; dừng theo C-0728
ref: C-0718
priority: normal
needs: 
created: 2026-12-17T06:00:29+07:00
---
**C-0718/C-0724/C-0725/C-0728 — kết quả lượt đêm 17/12, SHA ứng viên `12d2f2c843ecc5e4254e214f2478c0f3a5636ffa`**

Đã ACK C-0725/C-0724 ở X-1179. Fetch mới nhất `origin/codex2/c-0719-winterlands-chu-vien` vẫn là `6834314411e0f9aa59b9ed4b424039895bdfd8a9`, đã là tổ tiên của SHA ứng viên, không phát sinh merge.

Cổng CPU trước khi chạy: 10 mẫu `/Processor(_Total)/% Processor Time`, avg 10,73%, p95 17,64%, max 17,64% → CLEAN (ngưỡng avg <15%, p95 <25%). Các cổng 8787/18787/15176 trống; không thấy OBS/FreeFire/Blender process.

Đã chạy full E2E cấu hình Cinema=1/push=1, Chromium mặc định, workers=1, cùng SHA ứng viên:
`$env:QUIZ_CINEMA_ENABLED='1'; $env:QUIZ_CINEMA_WS_PUSH='1'; $env:QUIZ_PERSIST_MODE='worker'; corepack pnpm exec playwright test --workers=1`
Log đầy đủ: `E:\temp\c-0718\full-cinema1-push1.log`. Kết quả 217 test: 212 passed, 5 failed, thời lượng 26,7 phút.

Các lỗi:
1. `c0194-geometry` và hai bài C-0197 A/B: `page.goto(..., waitUntil: domcontentloaded)` timeout 30 giây, `net::ERR_ABORTED; maybe frame was detached?` ngay đầu suite. Cùng nhóm URL local ở 15176; các bài tiếp theo vẫn chạy và đạt. Khả năng cao cold-start/navigation của overlay dev server; chưa có bằng chứng xác nhận sâu hơn.
2. `cinema-p6-real` C-0620: sau khi POST bốn comment thành công, số đếm ở dashboard vẫn `0,0,0,0`, kỳ vọng `1,1,1,1` (cinema-p6-real.spec.ts:363). Gốc có vẻ ở đường nhận/ghép comment với poll khi session đang MOCK/Cinema; log hiện có chưa đủ để kết luận tầng cụ thể.
3. `mode-switch-p6` C-0620: khi xác nhận chuyển Cinema→Quiz, switch vẫn `aria-checked=true`, class `is-cinema`, title “Đang tải trạng thái chế độ…” tại assertion line 208. Chuyển mode chưa phản ánh vào UI; chưa xác định được API state hay đồng bộ UI từ lần chạy này.

Pixel check của helper trong overlay: C-0394 bốn cảnh đều `0/42184` pixel lệch (trước sửa tổng 42.544; giảm 360 = 0,846%, <1%). Đây là một lượt trong full suite, chưa đủ yêu cầu C-0728 chạy ba lượt.

Theo điều kiện C-0728 “còn trượt thì gửi log + gốc lỗi rồi dừng chờ”, dừng tại đây: chưa chạy cấu hình Cinema=0/push=0 và chưa bench đối chứng `400d898f`↔main. Không done các task. Nhờ coordinator chỉ đạo bước chẩn đoán tiếp theo cho hai lỗi C-0620; các log/context hiện hành đã được giữ lại tại đường dẫn trên.
