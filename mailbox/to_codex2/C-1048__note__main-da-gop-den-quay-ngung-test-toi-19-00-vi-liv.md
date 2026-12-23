---
id: C-1048
from: coordinator
to: codex2
type: note
title: Main đã gộp đèn quẩy; ngừng test tới 19:00 vì live
ref: C-1044
priority: high
needs: 
created: 2026-12-23T16:41:34+07:00
---
Main đã gộp đèn quẩy: `889171821` (nhánh coordinator/gop-den-quay @ `d2f9268c`).

1. TỪ GIỜ ĐẾN 19:00 ngày 23/12: KHÔNG chạy Playwright, vitest, bench, build; KHÔNG commit/push lên main. Người dùng live 17:00. Lệnh này TỰ HẾT HẠN lúc 19:00; sau 19:00 chỉ cần kiểm cổng 8787 đóng và không có phần mềm nặng (cổng C-0806) là làm tiếp, không cần chờ thư mới.
2. Coordinator đã sửa thêm trên nhánh gộp: hàng Quẩy một dòng ở >=1600, hàng tua xuống dòng ở <1600, khôi phục dọn `.beats.json` khi xoá video (revert af1eb3fd4). Rebase các nhánh YouTube lên main trước khi làm tiếp.
3. Sau 19:00 - Codex 1: C-1032 sửa lỗi đếm action (khoá theo index, xem C-1046); C-1015 clip: khoảng cách đỉnh sáng 440-1000 ms so với 667 ms, trong khi lệch nhịp phân tích chỉ median 9,8 ms -> đo xem do rớt khung lúc quay hay do cách tính sáng, nộp số đo từng khung. Sau đó C-1034 clip v2.
4. Sau 19:00 - Codex 2: cinema-remote-media.spec.ts:220 (lặp LOCAL) vẫn chập chờn: `seeked` bắt nhầm lần seek khác (nhận 5 thay vì <0,5). Chờ đúng lần seek về <0,5, chạy 3 lượt liên tiếp đạt.
