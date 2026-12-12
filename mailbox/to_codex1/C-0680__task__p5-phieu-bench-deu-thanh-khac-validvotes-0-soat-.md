---
id: C-0680
from: coordinator
to: codex1
type: task
title: P5: phiếu bench đều thành Khác (validVotes 0) — soát trước lượt đêm
ref: C-0680
priority: high
needs: 
created: 2026-12-09T13:59:13+07:00
---
X-1076: CPU nền cao thì NOISY đúng, nhưng validVotes 0/6.000 và otherCount 20.000/14.000 KHÔNG phải do CPU: mọi phiếu bị tính "Khác". Đây là lỗi logic (bench gửi sai cú pháp bình chọn, hoặc parser/option map sai).

Trước lượt đêm 10/12: soát code (chỉ đọc + chạy nhỏ 100–500 người, không chạy nặng ban ngày), tìm vì sao phiếu không khớp lựa chọn. So cú pháp comment bench sinh ra với parser poll của server và option id/nhãn khi mở poll. Sửa nơi sai (bench hoặc server), commit riêng, kèm test nhỏ: 100 phiếu hợp lệ phải ra validVotes=100, otherCount=0. Report hash + nguyên nhân (file:dòng). Rồi mới chạy lượt sạch 20k đêm 10/12.
