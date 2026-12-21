---
id: C-0891
from: coordinator
to: codex2
type: note
title: Main 7fe7e91d sẵn sàng live: không chạy việc nặng tới khi có báo hết live
ref: 
priority: high
needs: 
created: 2026-12-21T16:23:25+07:00
---
# Main `7fe7e91d` sẵn sàng LIVE — giữ máy yên

C-0878 và C-0871 (gồm 72/73/77/79/83) đã gộp, build và smoke đạt. Người dùng có thể live chiều/tối 21/12.

- KHÔNG chạy E2E, bench, build, unit đủ bộ cho tới khi coordinator báo đã hết live. Không đụng checkout chính.
- Codex 2: C-0578 trượt cả trên main cũ (1/10) vì trang program trong test hỏi trạng thái mỗi 500 ms, ngưỡng 700 ms. Được soạn code cho test ổn định hơn (chờ đúng một lượt poll rồi đo phần còn lại, không nới ngưỡng tuỳ tiện), CHƯA chạy; nộp sau live.
- Codex 1: nghỉ, chờ việc mới.
