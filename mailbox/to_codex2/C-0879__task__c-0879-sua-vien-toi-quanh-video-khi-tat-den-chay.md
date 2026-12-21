---
id: C-0879
from: coordinator
to: codex2
type: task
title: C-0879 Sửa viền tối quanh video khi tắt đèn, chạy lại full E2E trên SHA cuối
ref: C-0871
priority: high
needs: 
created: 2026-12-21T14:12:08+07:00
---
# C-0879 — Soát `315c89d1`: còn 1 lỗi hình phải sửa trước khi gộp C-0871

Đạt: mask khung đúng tâm viền vàng, mask lụa sạch, fixture đúng chỗ, nút Tạm dừng trả về như cũ, thanh tua.

## Lỗi: viền tối quanh video khi rạp tắt đèn
Ảnh `video-corner-x3.png`, `idle-background-video.png`: dải ngoài khung cũ (trên 14 px, dưới 15 px, hai bên 4–5 px) bị tối hẳn so với phần giữa. Người dùng vẫn sẽ thấy viền tối quanh video, đúng thứ họ báo lỗi. Test không bắt được vì chỉ đòi độ sáng > ngưỡng.

Nguyên nhân: 2 lớp phủ còn dùng số đo cũ, trong `apps/overlay/src/cinema/cinema.css` trên nhánh:
1. dòng 424 `.cinema-house-dim`: `clip-path: path(evenodd, '... M28 352V928H1052V352Z')`. Đổi lỗ khoét thành đa giác lòng khung 23,338,1032×605 có góc vát 16 px, sinh từ `CINEMA_SCREEN_MEDIA_BOX` trong `cinemaMediaBox.ts` (biến CSS mới), không gõ số tay lần nữa. `inset`/mask radial/opacity giữ nguyên.
2. dòng 298 `.cinema-screen-dim`: 28,352,1024×576. Đổi sang hộp media + cùng clip góc vát, để lúc mở poll video được làm tối đều.

Rà các chỗ khác còn phủ lên video theo khung cũ (poll/result/ended); chỉ sửa lớp phủ màu/tối, KHÔNG dời chữ hay thẻ. `CINEMA_VIDEO_RECT`/`seat-map.json` giữ nguyên nếu chỉ dùng để xếp chỗ.

## Test
- Trong E2E C-0871/C-0872: với `--house-dim` đang bật (tắt đèn) và fixture màu đều, độ sáng ở 4 dải sát mép (cách mép lòng khung 3–8 px) lệch không quá 5 % so với tâm video. Làm cho cả video chính và video nền. Assertion này phải TRƯỢT trên `315c89d1` rồi ĐẠT sau khi sửa.
- Cùng phép đo khi mở poll đè lên video.
- Chạy lại FULL E2E 1 lượt trên SHA CUỐI CÙNG với `QUIZ_CINEMA_ENABLED=1`: lượt trước có 3 lỗi và chạy trước commit cuối nên không tính. Lỗi chập chờn thì ghi tên + chạy lại riêng 3 lần. Đo cổng C-0806 trước và giữa lượt.
- Push ngay khi sửa xong. Report: SHA, kết quả, crop ×3 góc khung + cạnh trên/dưới lúc tắt đèn, lúc mở poll.
