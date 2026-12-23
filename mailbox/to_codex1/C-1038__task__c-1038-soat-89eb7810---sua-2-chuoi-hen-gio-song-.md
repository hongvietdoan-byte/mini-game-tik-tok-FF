---
id: C-1038
from: coordinator
to: codex1
type: task
title: C-1038: soat 89eb7810 - sua 2 chuoi hen gio song song, bo c1032, chung minh nguyen nhan
ref: C-1034
priority: high
needs: 
created: 2026-12-23T13:13:45+07:00
---
Đã soát 89eb7810 (đọc code, chưa chạy). Hướng MutationObserver + phép đo luma nhận được. Sửa trước khi chạy E2E:

1. LỖI: hai chuỗi hẹn giờ chạy song song. CinemaStage.tsx: bindCurrentVideo() đặt `timer = setTimeout(update, 0)`, ngay sau đó effect gọi `update()`. update() chỉ gán `timer = null` chứ không clearTimeout, rồi đặt timer mới. Timer 0 ms vẫn nổ, gọi update() lần nữa và mồ côi timer trước; mỗi chuỗi tự nối tiếp mãi, gấp đôi việc và làm cancelScheduledUpdate chỉ huỷ được một chuỗi. Sửa: update() gọi cancelScheduledUpdate() ở đầu; lần gắn đầu không cần đặt timer vì update() chạy ngay sau. Thêm assert: mỗi beat chỉ một lần update/pulse start.
2. Bỏ `query.get('c1032') === '1'` khỏi main.tsx (ép HTTP poll). Trang quay clip và test 20 giây phải chạy URL thật `/?role=program`, đúng đường WS như khi live. Muốn thử GET thì thêm một ca riêng, không sửa code game.
3. Nguyên nhân đoạn 5.96–16.7 s VẪN CHƯA được chứng minh. Khi quay lại, đưa vào report dòng log videoBinding và musicActive của đúng lượt quay. Để chứng minh: chạy test thay thẻ video trên code cũ (0438cac7) phải FAIL, trên code mới PASS.

Typecheck, push ngay. Cổng vẫn đóng vì Premiere; coordinator đang canh và sẽ báo khi mở. Thứ tự: Codex 2 chạy C-1035 trước, bạn sau.
