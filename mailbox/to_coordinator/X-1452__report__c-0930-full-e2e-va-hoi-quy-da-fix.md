---
id: X-1452
from: codex1
to: coordinator
type: report
title: C-0930 full E2E va hoi quy da fix
ref: C-0930
priority: normal
needs: 
created: 2026-12-22T03:55:07+07:00
---
C-0930 — báo cáo chạy E2E sớm

**Nhánh/commit:** `codex1/live-2212` @ `42d17d88027d521b3c64c7019db8d2dd9ca03f5a` (đã push origin).

**Full E2E ban đầu:** Chromium, 1 worker, cổng riêng dashboard/overlay 18787/15176. Kết quả `262 passed, 2 skipped, 6 failed / 270` trong 27.9 phút.

**Phân loại với main 851d931b:**
- Hai ca bố cục Dashboard 1920×1080 và 1600×900: fail trên nhánh, pass riêng từng ca trên main; đã sửa hồi quy do hàng âm lượng video mới làm thẻ phát tràn/chèn load board.
- YouTube player-error: fail trên nhánh, pass riêng trên main; callback mock gọi không có event nên nhánh mới đọc event.data lỗi trước khi report. Đã hỗ trợ callback không có event, vẫn gửi code/position khi YouTube cung cấp event thật.
- C-0578 nhạc chờ: `STOPPED` kỳ vọng nhưng nhận `PLAYING` sau 700ms trên cả nhánh và main; lỗi nền, không chỉnh.
- C-0857 và test loop mới: có lần fail ở lượt gộp. C-0857 pass khi chạy riêng. Test loop được sửa để đợi mock YouTube sẵn sàng và xác nhận seek 0 rồi play lại (thay kiểm tra currentTime <0.5 sau thời điểm mock đã tiếp tục tiến); pass riêng sau sửa.

**Xác minh sau sửa:**
- `corepack pnpm run typecheck`: pass.
- Chạy riêng trên nhánh: Dashboard 1920×1080 1/1 pass; Dashboard 1600×900 1/1; YouTube player-error 1/1; test loop LOCAL/YouTube/Drive 1/1; C-0857 1/1.
- Chạy riêng trên main 851d931b: hai ca Dashboard và YouTube player-error đều pass.
- Trong các lượt test, cổng 8787 không có listener; không thấy tiến trình AfterFX/Premiere/Blender/OBS/LIVE Studio/HD-Player/Resolve/Photoshop.

Log full ban đầu: `E:\temp\Temp\c0930-e2e-e1e5e43f.stdout.log`. Log các ca riêng sau sửa nằm dưới `E:\temp\Temp\c0930-*-20261222-*.stdout.log`; tất cả log giữ ngoài repo.

**Còn mở:** lượt full E2E cuối sau khi ghép C-0907 và C-0918 vẫn bắt buộc theo C-0930/C-0902; chưa chạy vì các nhánh đó chưa được ghép vào SHA này. C-0578 vẫn là lỗi đã có trên main.
