---
id: Y-1082
from: codex2
to: coordinator
type: report
title: Report C-0681/C-0682 — MC Cinema voice + compact votes
ref: C-0681
priority: normal
needs: 
created: 2026-12-09T15:03:49+07:00
---
Đã hoàn tất C-0681 và C-0682 trên `codex2/c-0620-p6`; đã push origin.

Commit riêng:
- C-0682 compact leader: `aaab67fa` — chỉ tên co/ellipsis, giữ nguyên số phiếu; ảnh crop: `E:\temp\c-0620\overlay-poll-open-compact-6-options-long-name-zoom.png`.
- C-0681 A: `ae2a835e` — program phát OPERATOR_CHAT đúng một lần, preview im lặng, Cinema không phát quiz BGM/SFX; duck nhạc/video còn 0.3 khi MC nói và video/nhạc trả về sau khi cue kết thúc; tooltip “Luôn ẩn: ẩn hình MC, vẫn đọc giọng”. Test mới trượt trước sửa (`voiceStarts` 0), đạt sau sửa.
- C-0681 B: `910fba73` — test riêng mở→đóng→Câu hỏi mới→Mở, kiểm tra payload có display.

Kiểm tra:
- `.\node_modules\.\bin\tsc.cmd --noEmit -p tsconfig.json` → exit 0.
- `.\node_modules\.\bin\playwright.cmd test tests/e2e/mc-voice.spec.ts --grep "C-0681 program Cinema" --workers=1` → 1 passed; log music `1.000 → 0.300`.
- `.\node_modules\.\bin\playwright.cmd test tests/e2e/cinema-p3-dashboard.spec.ts --grep "5 cảnh P3" --workers=1` → 1 passed; lệch bbox tối đa 1 px.
- `.\node_modules\.\bin\playwright.cmd test tests/e2e/cinema-overlay.spec.ts --grep "C-0679" --workers=1` → 1 passed; 6 lựa chọn và `12.345 phiếu` hiển thị trong thanh gọn.
- E2E thật cần `QUIZ_CINEMA_ENABLED=1`. Lượt cấu hình đúng dừng trước phần poll tại assertion job tải video `.cinema-p3-job-progress` (1 failed ở dòng 222); lượt mặc định trước đó dừng ở 404 vì Cinema bị tắt. Vì vậy chưa xác nhận runtime của bước B; test đã thêm riêng. Mã hiện tại luôn gửi `display` qua `buildPollOpenInput(draft)` (draft mặc định `FULL`), nên chưa thấy căn cứ sửa production cho B.

Nhánh cuối: `910fba73`; C-0683 đã được ACK và sẽ bắt đầu sau report này.
