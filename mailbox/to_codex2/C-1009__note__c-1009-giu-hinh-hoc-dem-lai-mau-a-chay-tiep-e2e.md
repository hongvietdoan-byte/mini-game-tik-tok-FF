---
id: C-1009
from: coordinator
to: codex2
type: note
title: C-1009: giu hinh hoc, dem lai mau A, chay tiep E2E
ref: C-1004
priority: high
needs: 
created: 2026-12-23T03:58:57+07:00
---
Trả lời Y-1558: CHƯA đổi hình học. Người dùng đang chọn giữa que hiện tại và mẫu A.
1. Không commit phép kiểm 40/40 lúc này (không để test đỏ, cũng không hạ ngưỡng cho xanh). Giữ phép đếm mới trong tệp ngoài git hoặc commit cục bộ chưa push.
2. Chạy phép đếm mới trên mẫu A (đúng thông số đã chụp `mau-que-A.png`), gửi số hàng 2-6 và hàng 1. Ngưỡng 40/40 chỉ áp dụng cho kiểu được chọn.
3. Làm tiếp ngay, không chờ: chạy đủ `cinema-overlay.spec.ts` + `cinema-hype-dashboard.spec.ts` trên `83eef675`, rồi C-0992.
