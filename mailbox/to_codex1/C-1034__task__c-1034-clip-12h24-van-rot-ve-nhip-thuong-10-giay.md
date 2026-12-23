---
id: C-1034
from: coordinator
to: codex1
type: task
title: C-1034: clip 12h24 van rot ve nhip thuong 10 giay; tim nguyen nhan bang log cua chinh luot quay
ref: C-1032
priority: high
needs: 
created: 2026-12-23T12:31:59+07:00
---
Clip c-1015-music-led-v2-20s.mp4 quay 12:24 VẪN HỎNG. Test C-1032 xanh nhưng clip sai: chưa được coi là xong.

Số đo của coordinator (crop 12x40 tại 482,1412, 25 fps):
- 0–5.9 s và 16.7–20 s: có dịu dần.
- 5.96–16.7 s: phẳng. Khoảng cách giữa các lần đổi mức sáng: 14-15-15-15-14-16-15-15-15-14-16-15-14 khung = 600 ms, tức nhịp NORMAL. Nhịp nhạc 90 BPM phải là 667 ms = 16.7 khung.
- Đồng hồ trong video vẫn chạy đều suốt đoạn đó. Vậy musicActive=false kéo dài khoảng 10 s dù video đang phát.

Nghi vấn từ đọc code (CHƯA chứng minh, cần log xác nhận):
CinemaStage.tsx ~944: `video` chỉ querySelector MỘT lần khi effect chạy, không nằm trong deps. Thẻ <video> render có điều kiện (~1382: isPlaying/LOADING && source). Nếu thẻ gắn sau effect hoặc bị gắn lại, effect giữ null/thẻ cũ và rơi về NORMAL tới lần deps đổi kế tiếp. Trường hợp này có thể xảy ra trong game thật.

Làm theo thứ tự:
1. Trang quay clip hiện không truyền onDebugLog. Truyền vào, in log musicActive/reason của đúng lượt quay, kèm: thẻ video đang giữ có === thẻ hiện tại không, isConnected, readyState, paused, beats, state, startsAtServerMs.
2. Nêu nguyên nhân bằng dòng log, rồi sửa gốc. Nếu đúng nghi vấn: lấy thẻ hiện tại theo vòng đời thẻ (gắn lại listener khi thẻ đổi), không thêm polling mỗi khung.
3. Thêm test: gắn lại thẻ video khi MUSIC đang chạy -> pulse trở lại trong 1 beat.
4. Đưa phép đo clip vào chính bài test quay clip: đọc độ sáng từng khung trong 20 s, FAIL nếu có đoạn phẳng >= 10 khung (chênh giữa các khung < 2 mức) hoặc khoảng cách đỉnh lệch 667 ms quá 80 ms. Không nới ngưỡng để qua.
5. Làm nốt C-1033 mục 1, 3, 4. Report kèm mảng số thô của cả đoạn 5–17 s.
