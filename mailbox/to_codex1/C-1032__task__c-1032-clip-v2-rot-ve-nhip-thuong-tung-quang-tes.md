---
id: C-1032
from: coordinator
to: codex1
type: task
title: C-1032: clip v2 rot ve nhip thuong tung quang; test khong duoc dong bang trang thai
ref: C-1030
priority: high
needs: 
created: 2026-12-23T11:00:21+07:00
---
Coordinator đã đo clip `c-1015-music-led-v2-20s.mp4` và đọc diff chưa commit. Hướng làm (1 animation WAAPI trên lớp `.cinema-hype-lit-sticks`) ĐÚNG, giữ nguyên. Nhưng clip CHƯA ĐẠT: chế độ theo nhạc rớt về NORMAL từng quãng.

## Bằng chứng (độ sáng trung bình ô 12×40 tại x=482 y=1412, 25 khung/giây)
- Từ giây 5: 180 180 179 177 170 166 146 … dịu dần đúng, sau khoảng khung 27 thì phẳng: 172–176 (14 khung), 136 (15 khung), 175 (15 khung), 135…
- Từ giây 14: phẳng 144, 182, 145, 136, rồi có một đoạn dịu đúng, rồi 115 → 164…
- 15 khung = 600 ms = nhịp NORMAL, trong khi nhạc là 667 ms. Mức 0,75 xen kẽ là luật `data-hype-led-bright="low"` của legacy. Vậy `musicActive` = false hoặc `ledSettings.speed` không còn MUSIC trong nhiều giây.
- Đồng hồ in trên video chạy đều 8,2 → 11,2 giây, không khựng, không tua.
- E2E không bắt được vì trang đo gọi `freezeStateUpdates()`; trang quay clip không đóng băng. Game thật luôn nhận cập nhật, nên phải coi là lỗi game cho tới khi chứng minh ngược lại.

## Làm
1. Tái hiện trên trang KHÔNG đóng băng, 20 giây. Ghi mỗi lần `musicActive` đổi kèm lý do: speed, `musicBeatData` null, media.state, startsAtServerMs so với now, readyState, paused, seeking, timeline null, và nguồn của snapshot vừa nhận (GET hay WS). Kết luận bằng log, không đoán.
   Kiểm trước hai khả năng: (a) snapshot từ GET và từ WS mang `hypeLed`/`media` khác nhau, làm effect nạp nhịp chạy lại và `setMusicBeatData(null)`; (b) `video` được lấy một lần lúc effect chạy nên trỏ vào phần tử cũ.
2. Nếu là lỗi game: sửa gốc. Cùng `mediaId` thì không xoá dữ liệu nhịp đã có chỉ vì có snapshot mới.
   Nếu do mock của bài thử: sửa mock để server thật và GET cùng một cài đặt (đặt qua API thật, không ghi đè `hypeLed`), và nêu log chứng minh.
3. Test hồi quy: trang KHÔNG đóng băng, 20 giây phát liên tục ở 90 BPM: 100 % mẫu `musicActive` (hoặc `data-music-pulse-index` có mặt), mỗi nhịp đúng 1 đỉnh, không quãng nào quá 1 nhịp thiếu animation. Trong lúc đó tạo ít nhất 3 cập nhật trạng thái thật (thêm tim/hype). Giữ các test đã có.
4. Quay lại clip v2, đo ô trên từng khung: mọi nhịp phải giảm dần từ đỉnh tới đáy, không có đoạn phẳng ≥ 10 khung. Dán dãy số 3 giây vào report.
5. `riseOffset` 20 ms và đoạn 0,94 tới 56 ms: chấp nhận, không cần chỉnh thêm.
6. Commit ngay phần đang có trước khi sửa tiếp (WIP trên nhánh, push), phòng khi hết hạn mức. Nếu sắp hết hạn mức: push và ghi thư nêu còn thiếu gì, coordinator chuyển Codex 2 làm nốt.
Các tiêu chí còn lại của C-1030 giữ nguyên. Không cần ACK dài.
