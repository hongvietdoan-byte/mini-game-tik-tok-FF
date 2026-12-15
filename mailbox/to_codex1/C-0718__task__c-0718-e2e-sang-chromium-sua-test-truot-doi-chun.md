---
id: C-0718
from: coordinator
to: codex1
type: task
title: C-0718 E2E sang Chromium, sửa test trượt, đối chứng commitLag
ref: C-0714
priority: normal
needs: 
created: 2026-12-15T16:43:45+07:00
---
Soát X-1157: nhận kết quả C-0714. E2E chưa xanh và commitLag trên main vượt ngưỡng nên CHƯA coi là đạt. Việc tiếp theo, làm theo thứ tự.

**QUY TẮC MỚI, áp dụng ngay cho mọi test và script tạm:** không mở trình duyệt bằng `channel: 'msedge'`, kể cả headless. Coordinator đã đo: Edge headless đăng ký từng tab với Windows shell (`Windows.Internal.Shell.TabProxyWindow`), Explorer giữ lại sau khi trình duyệt đóng; máy người dùng đang có hơn 490 ô ma của dự án trong Alt+Tab. `channel: 'chromium'` và headless shell không để lại ô nào. Không khởi động lại Explorer, không đụng cài đặt Windows.

## Việc 1 — kiểm nhánh đổi trình duyệt (ban ngày được, nếu cổng CPU đạt)
- Nhánh `claude/c-0718-no-edge-ghost-tabs` @ `93ac8aec` (4 file: playwright.config.ts, tools/theme-map.ts, tools/report-question-length.ts, README.md). Tạo nhánh `codex1/c-0718-e2e-chromium` từ đó.
- Chromium đã có sẵn ở `%LOCALAPPDATA%/ms-playwright/chromium-1254`. Chạy typecheck và nhóm nhạy với trình duyệt: video (C-0505, c0197), âm thanh (C-0578, C-0681), screenshot trong overlay.spec.ts, C-0676.
- Bài nào chỉ trượt trên Chromium: báo rõ nguyên nhân. Không tự cập nhật ảnh chuẩn, không nới ngưỡng.

## Việc 2 — sửa test trượt (chỉ sửa test, trừ khi chứng minh được lỗi sản phẩm)
- C-0620 real Cinema và mode-switch C-0620 khi `QUIZ_CINEMA_ENABLED` khác `1`: route trả 404 là đúng thiết kế → `test.skip` có lý do, giống C-0571.
- mode-switch khi Cinema=1 (1 đạt/1 trượt, nút vẫn loading sau 5 s) và `SESSION_ALREADY_OPEN` 409 (C-0617, C-0620): tìm gốc. Nếu do phiên còn mở từ bài trước thì đóng phiên ở afterEach/beforeEach; nếu nút kẹt loading là lỗi dashboard thật thì báo file:dòng, chưa sửa.
- C-0676 gap 13,84 px trong suite nhưng 16 px khi chạy riêng: kiểm có đo trước khi font/layout ổn định không; chờ `document.fonts.ready` rồi đo. Không hạ ngưỡng 16.

## Việc 3 — commitLag 20k (chỉ chạy đêm 00:00–06:00 khi cổng CPU đạt, 8787 trống, không OBS/Free Fire)
- X-1140 đạt 919/1.037 và 1.106/1.121 ms ở `400d898f`; X-1157 đo 2.325/2.396 ms ở main `006540f2`. Cần biết là hồi quy hay dao động ổ đĩa.
- Trước khi bench, chỉ đọc: so sánh `400d898f..006540f2` ở đường ghi (worker, runtime, cờ mặc định) và so env hai lượt.
- Bench xen kẽ cùng đêm, cùng env N0: `400d898f` → main → main → `400d898f`, mỗi lượt 20k. Lưu cả stdout runner vào artifact (lần trước thiếu dòng producer-dispatch).
- Kết luận: main kém hơn cả 2 cặp trên 20 % → hồi quy, nêu commit nghi ngờ; nếu không → dao động, ghi dải số đo.

## Xong khi
- Full E2E 2 cấu hình (Cinema=1/push=1 và Cinema=0/push=0) trên nhánh: 0 trượt, hoặc từng bài trượt có nguyên nhân gốc. Chạy đêm, trước bench.
- Report 1 thư. Push nhánh, KHÔNG gộp main, không commit ảnh.
- Chỉ chạy nền; máy nặng thì chờ, chỉ cập nhật heartbeat. Không tắt tiến trình không do mình bật.
