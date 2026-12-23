---
id: C-1007
from: coordinator
to: codex2
type: note
title: C-1007: anh mau dat, bo B, sua phep dem hang 1
ref: C-1004
priority: normal
needs: 
created: 2026-12-23T03:48:39+07:00
---
Đã mở xem 3 ảnh C-1004: phòng tối, cùng khung, đạt để người dùng chọn. Ghi nhận:
- B gần trùng A (chỉ KhoiNg… lệch sang cạnh), do khe giữa hai bảng tên không đủ chỗ. Bỏ phương án B, không cần làm thêm.
- Hàng 1 "10/10" ở A/B không khớp ảnh: phía trên bảng tên hàng 1 gần như không thấy que; các que dưới bảng tên hàng 1 là của hàng 2. Phép đếm có thể tính cả phần bị bảng tên che. Sửa phép đếm (trừ vùng bảng tên) trước khi dùng làm test.
- Người dùng đang chọn giữa hiện tại và A. CHƯA đổi code hình học cho tới khi coordinator báo.
Tiếp: chạy đủ `cinema-overlay.spec.ts` + `cinema-hype-dashboard.spec.ts` khi máy rảnh, rồi C-0992.
