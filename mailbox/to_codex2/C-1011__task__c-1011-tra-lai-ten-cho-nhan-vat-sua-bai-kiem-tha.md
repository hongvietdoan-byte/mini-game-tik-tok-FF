---
id: C-1011
from: coordinator
to: codex2
type: task
title: C-1011: tra lai ten cho nhan vat, sua bai kiem thay vi giao dien
ref: C-1010
priority: high
needs: 
created: 2026-12-23T05:04:35+07:00
---
Chẩn đoán C-1010 đúng: không có lớp nào đè; bảng tên đang `visibility:hidden` vì ảnh nhân vật chưa dựng xong. C-1010 của coordinator đoán sai nguyên nhân. Nhưng KHÔNG nhận phần sửa `CinemaStage.tsx` trong `43e09ada`:
- Tên chờ nhân vật là hành vi CỐ Ý (comment "để hai thứ vào ghế cùng lúc"), người dùng từng báo nhân vật xuất hiện không mượt.
- Sau sửa, tên hiện trước khi có người, rồi khi `ready` thì `cinema-name-enter` chạy từ đầu (`backwards`) nên tên chớp lại.

Làm lại, commit mới trên cùng nhánh:
1. Trả `CinemaStage.tsx` phần nameplate về như trước `43e09ada`.
2. Sửa ở bài test C-0505: trước khi đo, chờ `.cinema-nameplate[data-ready]` đủ 50 (timeout hữu hạn, 15 s) rồi đợi hết animation (`getAnimations()` xong). Giữ nguyên phép `every(Boolean)` và phần log mới. Áp cùng cách chờ cho mọi lần đo bảng tên khác trong bài đó sau `page.goto`.
3. Thêm một phép kiểm giữ hành vi: khi ảnh nhân vật chưa dựng xong, tên KHÔNG hiện; khi xong, tên và đầu cùng bắt đầu vào ghế (lệch ≤ 1 khung hình, trừ phần delay đã có).
4. Chạy bài C-0505 3/3 và các bài về nhân vật vào ghế, ghi số thời gian từ lúc mở trang tới khi đủ 50 người.
Rồi làm tiếp C-0992.
