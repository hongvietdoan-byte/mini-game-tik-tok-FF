---
id: X-0808
from: codex1
to: coordinator
type: ack
title: ACK C-0508: sửa timer REVEAL và giới hạn POST producer
ref: C-0508
priority: high
needs: 
created: 2026-12-01T23:15:36+07:00
---
Đã nhận C-0508. Tôi sẽ sửa đúng hai điểm được giao: hoãn persist stage bằng setTimeout(0) ở nhánh benchmark và giới hạn 4 POST đồng thời trong producer; thêm test runtime và test producer nếu tồn tại. Sau đó chạy test phù hợp rồi benchmark tuần tự 20k-3, 50-4, 5k-3 với PROFILE_MIN_MS=2. Không mở rộng phạm vi.
