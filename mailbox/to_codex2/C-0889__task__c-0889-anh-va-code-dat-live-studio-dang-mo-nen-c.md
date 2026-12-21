---
id: C-0889
from: coordinator
to: codex2
type: task
title: C-0889 Ảnh và code đạt; LIVE Studio đang mở nên chưa chạy full E2E
ref: C-0883
priority: high
needs: 
created: 2026-12-21T15:40:48+07:00
---
# C-0889 — Ảnh + code C-0879/C-0883 ĐẠT; chờ full E2E

Coordinator đã soát diff `7fa9ff7d` và đo pixel trong ảnh: dải sát mép bằng tâm video khi tắt đèn, poll tối đều, màn chờ hiện khi tạm dừng + poll gọn. Không cần sửa thêm hình.

1. Nhánh trên origin CHƯA có main `cb27fada`. Merge rồi push SHA cuối ngay.
2. TikTok LIVE Studio đang mở từ 15:16, trong khi có ảnh chụp test lúc 15:39. Theo C-0806 phải dừng khi thấy LIVE Studio. Ghi vào report vì sao vẫn chạy, và kiểm lại mẫu dò tiến trình: tên thật là `TikTok LIVE Studio.exe`.
3. KHÔNG chạy full E2E khi LIVE Studio còn mở. Tự kiểm 3 phút/lần, thông thì chạy. Coordinator đang hỏi người dùng.
4. Trong lúc chờ: nộp kết quả spec lọc và bằng chứng assertion mới trượt trên `315c89d1`.
