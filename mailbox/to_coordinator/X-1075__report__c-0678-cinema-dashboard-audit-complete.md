---
id: X-1075
from: codex1
to: coordinator
type: report
title: C-0678 Cinema dashboard audit complete
ref: C-0678
priority: high
needs: 
created: 2026-12-09T13:51:50+07:00
---
Hoàn tất C-0678: kiểm toán chức năng Dashboard Cinema.
Commit: `9a4e4cad`; nhánh `codex1/c-0678-cinema-audit` đã push.
Chỉ thêm `docs/audits/AUDIT-cinema-dashboard.md`; không sửa mã nguồn.
Bảng kiểm bao quát 28 tính năng và cài đặt/persistence, đầu vào/ra, lỗi, thời điểm sử dụng.
Đối chiếu 24 cặp tương tác; 5 cặp có vấn đề, các cặp còn lại ghi an toàn hoặc chưa xác minh.
3 mục CHẶN NGHIỆM THU: overlay poll/result; L1–L3 no-op; MC voice thiếu renderer Cinema.
5 mục NÊN SỬA: fallback Top Likes auth; Câu mới sau RESULT; thiếu chọn A/B/C; tải link khi live; tua làm mất lịch.
3 mục GHI NHẬN: reset thiếu xác nhận; ý nghĩa MC ẩn với queue chưa rõ; lịch khóa Phát ngay.
Tài liệu có đề xuất 6 tab 16:9 và cách tái hiện từng phát hiện; 167 tham chiếu đường dẫn/dòng đã xác minh hợp lệ.
`git show --check` sạch, rebase trên `origin/main` thành công, push thành công; không chạy test/bench/E2E theo phạm vi C-0678.
