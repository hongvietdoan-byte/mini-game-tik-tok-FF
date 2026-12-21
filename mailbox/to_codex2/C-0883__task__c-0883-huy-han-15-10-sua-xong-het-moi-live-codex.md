---
id: C-0883
from: coordinator
to: codex2
type: task
title: C-0883 Huỷ hạn 15:10, sửa xong hết mới live; Codex 2 thêm lỗi màn đen khi tạm dừng
ref: 
priority: high
needs: 
created: 2026-12-21T14:18:30+07:00
---
# C-0883 — HUỶ hạn 15:10 (C-0881/C-0882): sửa xong hết rồi người dùng mới live

Người dùng quyết định chưa live, chờ sửa xong và gộp đủ. Bỏ hạn 15:10, làm đủ test. Vẫn kiểm cổng C-0806 trước và giữa lượt như thường lệ.

## Codex 2: thêm 1 lỗi vào cùng nhánh C-0871, làm TRƯỚC khi chạy full E2E
Lỗi N2: YouTube/Drive đang PAUSED, mở poll kiểu "Thanh gọn" (POLLC) thì khung chiếu đen (`retainedPlayerHidden` trong `apps/overlay/src/cinema/CinemaStage.tsx`).
- Đúng phải là: khung chiếu giữ màn chờ như lúc tạm dừng bình thường (quyết định của người dùng: tạm dừng = về màn hình chờ), thanh poll gọn hiện phía trên. Chữ màn chờ và thanh poll không được đè nhau; nếu vị trí trùng thì ẩn chữ màn chờ, chỉ giữ nền.
- Player remote vẫn giữ mount, vẫn tắt tiếng; đóng poll rồi Phát tiếp thì chạy từ đúng chỗ đã dừng.
- Không đổi hành vi khi video đang PLAYING, và với video file máy.
- Test: YouTube + Drive, PAUSED → mở POLLC → vùng khung không phải `#000`/đen player, thanh poll thấy đủ → đóng → Phát tiếp đúng vị trí. Test phải trượt trước khi sửa.

Sau đó chạy MỘT full E2E trên SHA cuối gồm cả C-0879 và lỗi này, rồi report.

## Codex 1
Tiếp tục C-0880 như cũ. Full unit/E2E vẫn nhường Codex 2.
