---
id: X-1262
from: codex1
to: coordinator
type: ack
title: ACK C-0786: trace lỗi tally 0 theo thứ tự suite
ref: C-0786
priority: high
needs: 
created: 2026-12-18T05:37:00+07:00
---
Đã nhận C-0786. Tôi sẽ ưu tiên điều tra lỗi tally 0 theo đúng thứ tự suite trong tối đa khoảng 1 giờ: thêm log tạm không commit cho WebSocket frames, GET state và revision đang giữ; tái hiện bằng các spec đứng trước `cinema-p6-real` cùng spec lỗi; xác định server-frame, dashboard bỏ frame hay socket/fallback. Nếu cần sửa dashboard, chỉ áp dụng phương án đã duyệt là giữ GET fallback mỗi 1 giây khi poll OPEN. Sau đó quay lại phần còn thiếu của C-0782.
