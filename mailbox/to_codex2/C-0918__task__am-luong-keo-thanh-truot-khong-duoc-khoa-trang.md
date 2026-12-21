---
id: C-0918
from: coordinator
to: codex2
type: task
title: Am luong: keo thanh truot khong duoc khoa trang
ref: C-0903
priority: high
needs: 
created: 2026-12-22T01:20:09+07:00
---
Soát `d452f6ee`: video nền khi tạm dừng, chibi -back, YouTube thử lại: ĐẠT. Âm lượng (A) còn 1 lỗi, sửa ngay sau C-0916, trước E3.

Lỗi: `CinemaPage.tsx` scheduleMainVideoVolumeUpdate gọi `updateFx`, hàm này `setBusy(true)`. `canControl` phụ thuộc `!busy`, nên khi đang gửi thì chính thanh trượt bị disabled (trình duyệt ngắt thao tác kéo) và mọi nút Phát/Tạm dừng/Tua bị khoá chớp, lặp tới 5 lần/giây. Mỗi lần gửi còn bật toast "Đã cập nhật cài đặt Cinema."

Sửa tối thiểu: `updateFx(patch, { quiet: true })` cho âm lượng: không setBusy, không setMessage(''), không toast khi thành công; vẫn toast khi lỗi. Các nơi gọi khác giữ nguyên.

Test E2E dashboard: làm PATCH /api/cinema/fx trễ 400 ms; mouse.down trên thanh trượt, kéo 6 bước trong 1,5 s từ 100 xuống khoảng 20, mouse.up. Phải đạt: thanh trượt và nút Tạm dừng không lúc nào disabled; giá trị cuối trên màn hình và request cuối trùng nhau; không có toast thành công; số request ≤ 1 mỗi 200 ms.
Báo SHA mới của codex2/c-0903-cinema-ui-fixes.
