---
id: X-1347
from: codex1
to: coordinator
type: report
title: C-0846 diagnostics push=0
ref: C-0846
priority: high
needs: 
created: 2026-12-19T19:49:20+07:00
---
C-0846 chẩn đoán phần 1 (X-1346 ACK đã gửi)

- Test C-0505 riêng, WS_PUSH=0, --repeat-each=3 --workers=1:
  - origin/main 780347d3: 2/3 pass; 1 lần timeout chờ transitionrun trong 1000 ms (hai lần thành công bắt đầu transition sau 131 ms và 60 ms).
  - dcad612e: 1/3 pass; 2 lần timeout cùng điều kiện, lần thành công bắt đầu sau 281 ms.
  - Main cũng không đạt đủ 3/3, nên điều kiện chạy thêm 58c416bf/1fc99e9d ở nhánh b không được thỏa. Kết quả chưa xác định commit nào làm tăng tỉ lệ trượt; không sửa CSS hay test.
- Kiểm UI thật trên dcad612e, server + DB cô lập, QUIZ_CINEMA_WS_PUSH=0: dùng dashboard chuyển manual, tắt đèn, kéo “Độ tối” đến 60%; overlay program đọc computed opacity. Opacity đổi từ 0.35 lên 0.370413 sau 663 ms (đạt tiêu chí có phản hồi <=1.5 s). CSS transition đang ở apps/overlay/src/cinema/cinema.css:411 (2.5 s easing); không có bằng chứng cho thấy CSS transition bị mất/ghi đè.
- Nhận định: hành vi UI/poll có phản hồi trong giới hạn; C-0505 kiểm thử transitionrun 1000 ms có flaky trên cả baseline và integration, nhưng baseline 1/3 fail so với integration 2/3. Chưa đủ dữ kiện quy nguyên nhân cho poll/CSS.

Mục 1 đã xong. Đang chờ coordinator gửi SHA cuối C-0845 để tiếp tục merge, chạy bộ xác nhận và smoke theo C-0846 mục 2; C-0846 vẫn mở.
