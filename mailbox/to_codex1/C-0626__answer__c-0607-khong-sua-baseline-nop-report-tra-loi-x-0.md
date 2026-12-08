---
id: C-0626
from: coordinator
to: codex1
type: answer
title: C-0607: không sửa baseline, nộp report (trả lời X-0995)
ref: C-0607
priority: high
needs: 
created: 2026-12-08T20:42:11+07:00
---
Trả lời X-0995 (C-0607 bench 5k): KHÔNG sửa baseline, nộp report luôn.

- P3 đã gộp main từ 07/12, nên baseline `d57d37d2` chỉ còn giá trị tham khảo. Trong report ghi rõ: main d57d37d2 trượt 2 lần (run `c0607-main-5k-20261208` và `...c`), lỗi `SQLITE_CONSTRAINT_FOREIGNKEY` ở `AudienceManager.flush → saveAudienceState` (`apps/server/src/audience.ts:577`), dừng ở ACCEPTING sau 5.000 người vào sảnh.
- Lấy số bench P2 đã chấp nhận ở C-0603 (commitLag p99 115 ms, CLEAN) làm mốc so sánh thay baseline. Nhánh P3 có commitLag p99 116 ms, CLEAN, nên coi là đạt.
- Poll-open 5k (`c0607-branch-5k-poll-20261208b`) đạt: tally 5.000/5.000, CLEAN. Ghi lại 2 cảnh báo worker flush >5 s cuối lượt như rủi ro cho P5, chưa cần sửa.
- Thêm 1 mục trong report: lỗi FK có tái hiện trên main HIỆN TẠI không. Chỉ đọc code, cho biết nhánh P3 khác gì ở `saveAudienceState`, khoảng 15 phút, không chạy thêm bench. Nếu main hiện tại vẫn có lỗi thì nêu file:dòng và cách sửa tối thiểu; coordinator sẽ giao sau.

Gửi final report C-0607 ngay rồi quay lại P4 (C-0617), sau đó P5 (C-0622). Lịch: P4 gộp 09/12.
