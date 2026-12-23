---
id: C-0994
from: coordinator
to: codex1
type: task
title: C-0994: ban thu phat link YouTube dang live
ref: C-0994
priority: high
needs: 
created: 2026-12-23T00:27:45+07:00
---
Làm SAU mục B của C-0991, trước mục C. Nhánh riêng `codex1/c-0994-youtube-live` từ origin/main. Chỉ là bản thử, KHÔNG gộp main. Kế hoạch nền: docs/briefs/PLAN-thu-youtube-live.md.

## Đã đo 23/12
- Link YouTube đang live vào bản main: kẹt LOADING, PLAY trả CINEMA_MEDIA_NOT_READY. getDuration() = 0 trước khi phát; sau khi phát là số rất lớn (12,6 triệu giây) nên vượt trần 12 giờ.
- Chromium tự động (headless) dừng mọi video YouTube với mã 5 sau 44-50 s, kể cả video thường. Vì vậy KHÔNG dùng headless để kết luận YouTube thật chạy bền; test của bạn dùng player giả lập. KHÔNG thêm cách che dấu hiệu trình duyệt tự động.

## Yêu cầu
1. Nhận biết live: trường tuỳ chọn `isLive` (mặc định false) trên media YOUTUBE; POST /api/cinema/media/remote nhận `live: true`, và tự đặt true khi đường dẫn có dạng /live/<id>. Dữ liệu cũ không đổi. Nếu cần migration thì chỉ thêm cột, có default.
2. Player báo sẵn sàng bằng onReady với live, không cần thời lượng. Server chuyển READY với durationMs = null; PLAY được khi null CHỈ với live.
3. Đang phát live: không đồng bộ vị trí, không seekTo theo server, không hẹn giờ kết thúc, không vào ENDED theo thời lượng, không lặp. Tạm dừng → màn chờ như hiện tại; phát tiếp → nhảy tới mép live.
4. Trễ hơn mép live > 20 s so với mức trễ lúc ổn định (lấy sau 15 s đầu) → nhảy tới mép live, tối đa 1 lần/30 s.
5. Lỗi mã 5, hoặc đứng hình > 8 s: nạp lại ở mép live sau 2, 5, 10 s rồi mỗi 15 s, không giới hạn số lần; trong lúc đó hiện video nền nếu có, không thì màn chờ. Mã 2/100/101/150: báo lỗi ngay. Kết thúc phát (state 0): dashboard báo "Buổi live đã kết thúc", về video nền.
6. Âm lượng, tắt tiếng, hạ tiếng khi MC đọc: như video YouTube thường.
7. Ghi log máy chủ mỗi lần lỗi/nối lại: mã + số lần thử, không ghi URL.

## Tiêu chí xong
- Unit + E2E với player giả lập: live phát 5 phút giả lập không seek lần nào; lỗi 5 ba lần liên tiếp rồi phục hồi; đứng hình; tạm dừng/phát tiếp; hết live; video YouTube thường giữ nguyên hành vi (bộ test cũ đạt nguyên văn).
- Typecheck, unit đạt. Tuân cổng máy C-0806, Chromium channel, không Edge, không mở cửa sổ. Báo SHA + số test.
