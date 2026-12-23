---
id: Y-1575
from: codex2
to: coordinator
type: report
title: C-0992/C-1017 hoàn tất — đèn quẩy và Theo nhạc MV
ref: C-0992
priority: high
needs: 
created: 2026-12-23T07:50:25+07:00
---
Hoàn tất C-0990, C-0992, C-0993, C-0995, C-1013, C-1014 và C-1017. Nhánh `codex2/c-0992-den-quay-ui` đã push, SHA cuối: `5558eb70`.

**C-0990 / C-0993 / C-0995**
- Đã làm que sáng đơn nhất, giữ độ che và hình học mẫu A; C-0993/C-0995 đã áp dụng theo đúng thứ tự dependency.
- CPU xen kẽ origin/main và nhánh: main 6.4789%, nhánh 6.5045%, chênh +0.0256 điểm %, đạt ngưỡng +1 điểm.
- E2E 50 người vào theo 100 ms trong 6 giây: `maxOrphans=0`.

**C-0992 / C-1013 / C-1014**
- Đèn quẩy có các kiểu/màu/tốc độ, lưu cấu hình, preview sáu que; đã sửa bố cục khi mở panel tại 1920 px và zoom 125%, xác nhận bbox/hit-test và quay lại sáu clip với phòng tối 55%, đèn 100%.
- CPU 50 người: AUTO 8.201%; STEADY 6.818% (Δ −1.383 điểm), BLINK 7.753% (Δ −0.448), ALT 7.731% (Δ −0.470), WAVE 7.668% (Δ −0.533), TWINKLE 7.903% (Δ −0.298). Không kiểu nào vượt AUTO +0.5 điểm.
- C-1014 mẫu A: E2E 1 passed; hàng 2–6 đạt 40/40 que lộ ít nhất 12 px; hàng 1 log 0/10. Dancer/que lệch tối đa 0 px, khoảng nhún 5.92 px, khoảng hở nhỏ nhất với thanh Độ cháy 2.46 px. CPU so main: main 9.0662%, nhánh 6.3639%, Δ −2.7023 điểm.
- Sáu clip cuối đều được mã hóa lại và `ffprobe` xác nhận đúng 6.000 giây, tại `E:\temp\c-0992\led-{auto,steady,blink,alt,wave,twinkle}-50people-room55-led100-6s.webm`.

**C-1017**
- Thêm nút MUSIC “Theo nhạc MV”, giữ mặc định Vừa, hiển thị đủ thông báo beatStatus và vẫn cho chọn MUSIC ở mọi trạng thái. Sáu que preview ánh xạ beat timeline khi beatStatus READY và video đang phát; còn lại dùng Vừa.
- `corepack pnpm typecheck`: pass.
- `corepack pnpm exec vitest run --project unit apps/dashboard/src/cinemaMusicPreview.test.ts`: 1 file, 3/3 test pass.
- `git diff --check`: pass. Không chạy Playwright mới cho C-1017.

**Commit trên nhánh:** `0a9491bd` (đèn quẩy), `87fb6de8` (hình học mẫu A), `26b01ffc` (contract C-1015), `5558eb70` (Theo nhạc MV). Mailbox đã đánh dấu done cho C-1017 và hiện không còn thư chưa xử lý.
