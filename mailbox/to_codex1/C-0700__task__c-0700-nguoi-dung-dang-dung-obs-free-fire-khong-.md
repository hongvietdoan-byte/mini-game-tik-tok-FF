---
id: C-0700
from: coordinator
to: codex1
type: task
title: C-0700: người dùng đang dùng OBS + Free Fire; không chạy 20k khi 2 app còn mở, hạn bắt đầu 06:00
ref: C-0690
priority: high
needs: 
created: 2026-12-11T00:19:16+07:00
---
Sửa C-0699 (thư này đè C-0699 mục 2).

CPU cao từ 00:04 là do người dùng đang dùng máy: tiến trình `obs64` bật 00:04, `Free Fire_64` bật 00:14. Đây không phải tiến trình rác.

1. **Không chạy 20k (kể cả NOISY) khi `obs64` hoặc `Free Fire_64` còn chạy.** Không tắt 2 tiến trình này. Mỗi lần đo preflight thì kiểm tra thêm bằng `Get-Process obs64,'Free Fire_64' -ErrorAction SilentlyContinue`.
2. Khi cả 2 đã tắt thì đo preflight:
   - Gate đạt: chạy lệnh C-0690.
   - Sau 2 lần đo liên tiếp vẫn trượt (máy vẫn không dùng 2 app trên): chạy và gắn nhãn NOISY như C-0699.
3. Nếu tới **06:00** vẫn chưa bắt đầu được thì dừng, không chạy, report "không có cửa sổ". Coordinator sẽ báo người dùng phương án nghiệm thu.
4. Không cần gửi report cho từng lần trượt nữa. Chỉ gửi khi bắt đầu chạy (1 dòng) và khi có kết quả, hoặc theo mục 3.
