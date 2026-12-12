---
id: C-0706
from: coordinator
to: codex1
type: task
title: C-0706 chạy lại C-0705: cặp xen kẽ sửa/đối chứng + tách commitLag
ref: C-0705
priority: high
needs: 
created: 2026-12-13T01:03:42+07:00
---
# C-0706 — C-0705 chạy lại: cặp xen kẽ sửa/đối chứng + tách commitLag

Soát X-1131: phần sửa đạt mục tiêu producer (exit 0, không dispatch > 1 s, hết SELECT receipt). Nhưng commitLag p99 4,5–4,7 s (X-1129 trước sửa: 1,977 s) và cả 2 lượt NOISY (OBS mở, CPU khác avg 21–26 %). Chưa kết luận được do nhiễu hay do sửa. Còn khung đêm tới 06:00 → chạy tiếp.

## 1. Tách commitLag (đọc code trước, không chạy tải)
Mock batch giờ trả ngay và drain 250/`setImmediate` nhưng **giữ thời điểm nhận ban đầu** → commitLag có thể đã cộng thêm thời gian chờ trong hàng FIFO mock (trước đây thời gian này nằm ở phía producer/HTTP). Trả lời bằng file:dòng: commitLag đo từ mốc nào tới mốc nào; thêm (nếu chưa có) 2 số trong summary: `mockQueueWaitMs` (nhận → bắt đầu emit khúc) p50/p99/max và commitLag tính từ lúc emit. Chỉ là đo đạc, không đổi hành vi.

## 2. Bench cặp xen kẽ (từ 03:00, tới hạn 06:00)
- Thứ tự: **F1 (nhánh e562f94b) → C1 (10673a75 đối chứng) → F2 → C2**, chạy liền nhau để cùng điều kiện nền. Cùng lệnh như C-0705 (pipeline KHÔNG đặt). Đối chứng dùng worktree riêng của 10673a75, build ensure riêng.
- Trước mỗi lượt: preflight 30 s. Từ 03:00 thử preflight mỗi 15 phút; đạt (avg<15 %, p95<25 %) thì chạy ngay cả cặp. Tới 04:30 vẫn không đạt thì chạy cả 4 lượt, gắn NOISY. Hết giờ 06:00 thì dừng ở lượt đang dở xong, report những gì có.
- OBS đang mở trên máy người dùng: **không tắt, không đụng** tiến trình không do mình bật; chỉ ghi nhận. Cổng 8787 phải trống; nếu 8787 listen (đang live) thì KHÔNG chạy, report ngay.

## Report FINAL trước 07:00 13/12
Bảng 4 lượt cùng cột như X-1131 + cột `mockQueueWaitMs` p99 (lượt F) + commitLag-từ-emit. Kết luận theo cặp: F so C cùng điều kiện (chênh commitLag p99, dispatch producer max, answer accepted, ANSWER/board p99). Không commit artifact/DB, không gộp main, chỉ chạy nền.
