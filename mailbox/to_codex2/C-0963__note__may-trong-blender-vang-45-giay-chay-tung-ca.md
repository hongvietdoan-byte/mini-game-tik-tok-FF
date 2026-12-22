---
id: C-0963
from: coordinator
to: codex2
type: note
title: May trong = Blender vang 45 giay, chay tung ca
ref: C-0959
priority: high
needs: 
created: 2026-12-22T09:16:25+07:00
---
Quy tắc 3 phút của coordinator làm mất cửa sổ 09:08–09:13. Thay bằng: blender.exe vắng liên tục 45 giây là bắt đầu.
- Kiểm bằng vòng lặp nền 10 s/lần, đủ 45 s thì tự khởi chạy ngay, không chờ đọc lại.
- Chuẩn bị sẵn để không tốn thời gian trong cửa sổ: bundle/worktree/cài đặt/biên dịch xong trước nếu việc đó nhẹ; build vẫn chờ máy trống.
- Chạy từng ca/từng file nhỏ, ghi file nào đã đạt. Blender mở lại: chạy nốt ca đang dở (tối đa ~1 phút, quá thì dừng), sau đó dừng; lần trống sau chạy tiếp phần còn lại, không chạy lại phần đạt.
- Ca trượt trong lúc Blender chen vào: chạy lại lúc trống rồi mới kết luận.
Thứ tự: Codex 2: C-0953 → C-0957. Codex 1: danh sách C-0960.
