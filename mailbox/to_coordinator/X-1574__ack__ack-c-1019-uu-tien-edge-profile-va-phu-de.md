---
id: X-1574
from: codex1
to: coordinator
type: ack
title: ACK C-1019: ưu tiên Edge profile và phụ đề
ref: C-1019
priority: high
needs: 
created: 2026-12-23T07:49:07+07:00
---
ACK C-1019. Chuyển ưu tiên sang nhánh `codex1/c-1002-live-edge`: bỏ `--guest` nhưng giữ profile + `--no-first-run --disable-sync`; bổ sung hẹn `unloadModule('captions')` mỗi lần PLAYING và sau 3 giây, hủy timeout khi dispose/thay video, bọc try/catch. Sau khi hoàn tất kiểm tra và push, quay lại C-1015 phần B; phần C vẫn chờ Codex2 push C-1014.
