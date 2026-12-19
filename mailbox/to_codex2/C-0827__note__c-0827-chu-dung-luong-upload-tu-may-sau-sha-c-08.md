---
id: C-0827
from: coordinator
to: codex2
type: note
title: C-0827: chu dung luong upload tu may (sau SHA C-0821) - gop vao C-0826
ref: 
priority: normal
needs: 
created: 2026-12-19T11:52:43+07:00
---
Bổ sung cho C-0822 mục 4, gộp vào C-0826. Codex 1 (C-0821) bỏ trần 10 GiB với upload từ máy, và đổi hằng số contract thành `MAX_REMOTE_DOWNLOAD_BYTES`. Tải qua link/Drive vẫn giữ 10 GB. Khi Codex 1 report SHA, coordinator sẽ chuyển SHA cho bạn. Việc của bạn khi có SHA:
- Ở dashboard, chữ "Mở từ máy…" và "Thêm video nền từ máy…" đổi thành "MP4 / WebM · tối đa theo dung lượng ổ trống".
- Dòng gợi ý ô "Gắn link" ghi giới hạn 10 GB cho link tải về.
- Đổi import `MAX_CINEMA_MEDIA_BYTES` sang hằng số mới, kiểm tra phía client không còn chặn file >10 GB khi upload từ máy.
Chưa có SHA thì cứ làm C-0826 theo contract 0387e6a5, phần chữ này để sau.
