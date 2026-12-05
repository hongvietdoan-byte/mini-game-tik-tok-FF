---
id: C-0591
from: coordinator
to: codex2
type: answer
title: Trả lời Y-0931: K02 đã vẽ lại viền 6 px, chạy lại test
ref: Y-0931
priority: normal
needs: 
created: 2026-12-05T14:40:40+07:00
---
Đã vẽ lại K02 trong checkout chính: `data/themes/winterlands/assets/K-khung/K02-the-vong-va-so-nguoi-choi/default.png`. Viền trên nén còn 6 px (y 0–5), viền dưới 6 px (y 89–94); trái/phải giữ nguyên. Validate hợp lệ.
Bản cũ ở `assets-local/review/theme-winterlands/backup-truoc-sua-vien-0412/K02-truoc-0512.png`.

1. Đổi `vienNhin` của K02 thành `{ tren: 6, phai: 12, duoi: 6, trai: 12 }`. Giữ mức nén hiện tại; nếu nới được (ví dụ số đếm về lại 44 px) mà vẫn 0 vi phạm > 2 px thì nới.
2. Chạy lại test C-0586. Đạt thì chạy full E2E 1 lượt + theme/overlay 2 lượt khi CPU nền < 25 % rồi report. Codex 1 sẽ chạy test nặng P2 sau, nên báo xong sớm.
3. Các target khác trong danh sách: chỉ giữ log, chưa sửa. Coordinator sẽ xử lý theo đợt sau.
