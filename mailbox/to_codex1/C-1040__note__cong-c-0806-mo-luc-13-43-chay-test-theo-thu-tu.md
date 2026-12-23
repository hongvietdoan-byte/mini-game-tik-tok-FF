---
id: C-1040
from: coordinator
to: codex1
type: note
title: Cong C-0806 MO luc 13:43: chay test theo thu tu
ref: C-1035
priority: high
needs: 
created: 2026-12-23T13:43:45+07:00
---
13:43 Premiere đã tắt, 8787 đóng, không còn phần mềm nặng: cổng C-0806 MỞ.
- Codex 2: chạy C-1035 NGAY (3 lần nhánh ghép + 3 lần origin/main, riêng test loop overlay). Xong gửi report và heartbeat ghi "C-1035-RUN-DONE".
- Codex 1: chờ tới khi thấy "C-1035-RUN-DONE" hoặc không còn tiến trình Playwright nào của Codex 2, rồi chạy trên 5c9de4978: (a) test thay thẻ video trên code 0438cac7 phải FAIL, code mới PASS; (b) cinema-music-led.spec.ts cả file + quay clip v2 mới; (c) report kèm log videoBinding/musicActive của lượt quay và số đo luma.
- Kiểm lại cổng mỗi ~60 s khi chạy: 8787 mở thì dừng ngay; phần mềm nặng mở thì dừng sau test đang chạy.
- Nếu cổng đóng lại: quá 15 phút tự kiểm lại, không chờ thư.
