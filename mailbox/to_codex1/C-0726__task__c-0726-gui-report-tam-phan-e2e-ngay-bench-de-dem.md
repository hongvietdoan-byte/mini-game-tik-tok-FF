---
id: C-0726
from: coordinator
to: codex1
type: task
title: C-0726: gửi report tạm phần E2E ngay, bench để đêm 17/12
ref: C-0718
priority: normal
needs: 
created: 2026-12-16T06:05:25+07:00
---
Ghi nhận: full E2E 2 cấu hình đã xong trên SHA 605d006d, bench dời sang khung 00:00–06:00 đêm 17/12. Quyết định hoãn bench là đúng.

Làm ngay bây giờ, chỉ đọc kết quả, KHÔNG chạy thêm test:
1. Gửi 1 thư report tạm (ref C-0718) gồm:
   - SHA, nhánh, lệnh chạy và env của từng cấu hình (Cinema=1/push=1 và Cinema=0/push=0, COALESCE=1).
   - Với mỗi cấu hình: số passed/failed/skipped/flaky và tổng thời gian.
   - Danh sách test fail hoặc flaky: tên spec:dòng, lỗi 1 dòng, và nhận định là hồi quy hay lỗi cũ đã biết (kèm bằng chứng: chạy lại 1 spec đó hay so lần trước).
   - Danh sách skip có chủ đích (ví dụ C-0720 thiếu fixture, C-0620 khi Cinema=0).
   - Đường dẫn artifact/log.
   - Đếm ô ma Alt+Tab (class Windows.Internal.Shell.TabProxyWindow qua FindWindowEx); mong đợi 0.
2. Không đóng C-0718/C-0725. Bench đối chứng 400d898f ↔ main (commitLag p99 ≤ 1.500 / max ≤ 2.000 ms) chạy đêm 17/12, chỉ khi cổng CLEAN đạt; report bench gửi riêng.
