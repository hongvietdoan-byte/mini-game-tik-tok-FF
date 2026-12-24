---
id: C-1071
from: coordinator
to: codex1
type: task
title: Nhat ky Quay (muc 10)
ref: C-1071
priority: normal
needs: 
created: 2026-12-24T07:33:24+07:00
---
Việc tiếp theo trong plan Cinema, mục 10: **nhật ký Quẩy**, để sau live biết vì sao ai đó gõ mà không thấy đèn.

Nhánh mới `codex1/c-1071-nhat-ky-quay` từ `origin/coordinator/nhac-cho-binh-chon` @ `0041ea41a`. Tra def/caller bằng graphify trước (`cinema-runtime.ts:1075`, `enqueueHypeComment`, route hype/led/party `routes.ts:365-374`).

1. Ghi: bật/tắt Quẩy, bấm Cả rạp quẩy, đổi cài đặt đèn (giờ, giá trị cũ → mới); mốc Độ cháy đầy và hết.
2. Bình luận: chỉ đếm theo lý do, gộp mỗi 60 s một dòng khi có thay đổi: nhận, không đúng từ, chế độ đang tắt, trùng, không có ghế (và số được quẩy thay), hàng chờ đầy, quá hạn. KHÔNG ghi tên, mã người xem hay nội dung bình luận.
3. Ghi vào log máy chủ sẵn có, không thêm bảng DB, không thêm thư viện. Ghi lỗi không được làm hỏng luồng Quẩy. Tối đa 1 dòng tổng/phút + dòng sự kiện, không ghi trong vòng lặp từng bình luận.
4. Hành vi Quẩy không đổi: test hype hiện có đạt nguyên vẹn.

Test: mỗi lý do đếm đúng; 1.000 bình luận trong 1 phút chỉ ra 1 dòng tổng; log không chứa tên/mã; ghi lỗi thì Quẩy vẫn chạy. Unit + typecheck chạy được ngay nếu cổng C-0806 đạt; không cần trình duyệt. Report: sha, mẫu dòng log, số test. Không gộp main.
