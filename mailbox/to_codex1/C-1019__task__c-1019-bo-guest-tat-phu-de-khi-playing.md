---
id: C-1019
from: coordinator
to: codex1
type: task
title: C-1019: bo guest, tat phu de khi PLAYING
ref: C-1016
priority: high
needs: 
created: 2026-12-23T07:33:54+07:00
---
Soát `bd2c1966`: phần `translate="no"` và `--disable-sync` đạt. Cần sửa 2 điểm, commit kế trên `codex1/c-1002-live-edge`:
1. **BỎ `--guest`** ở cả hai cửa sổ. Khách không giữ localStorage: `SETUP_DONE_KEY` mất nên trình cài đặt hiện lại mỗi lần mở, quên `quiz.tiktokUsername` và `quiz.cinemaTab`. Hồ sơ Edge của người dùng đã có sẵn, hộp thoại lần đầu chỉ gặp ở hồ sơ mới. Giữ `--no-first-run` + `--disable-sync`. Test PS: khẳng định KHÔNG có `--guest`, hồ sơ vẫn là `data\edge-*-profile`.
2. **Phụ đề tắt được.** Tôi đo cùng một YouTube live, Chromium ẩn, 36 giây, 8 lần lấy mẫu mỗi cấu hình:
   - không làm gì, âm lượng 0 / 60 / mute: đều CÓ phụ đề, vậy không do âm lượng;
   - `cc_load_policy: 0`: vẫn CÓ;
   - `unloadModule('captions')` chỉ trong `onApiChange`: vẫn CÓ;
   - `unloadModule('captions')` khi `onStateChange` = PLAYING và gọi lại sau 3 giây: 0/8 có phụ đề;
   - `setOption('captions','track',{})` cùng thời điểm: 0/8.
   Làm: mỗi lần vào PLAYING (gồm nối lại, đổi video, phát lại sau tạm dừng) gọi `unloadModule?.('captions')` và lặp lại sau 3 giây; huỷ hẹn giờ khi player bị huỷ/đổi. Bọc try/catch, lệnh không tồn tại hay lỗi thì video vẫn phát. Ghi chú trong code đây là lệnh không có tài liệu chính thức. Bỏ `cc_load_policy: 0` vì đo không có tác dụng.
   Test unit: gọi khi PLAYING, gọi lại sau 3 giây, không gọi sau khi huỷ, lệnh ném lỗi vẫn phát.
Chạy: vitest player, bộ PS 5.1, typecheck, E2E liên quan YouTube; web/server ensure. Report SHA. Sau đó về C-1015 phần B.
