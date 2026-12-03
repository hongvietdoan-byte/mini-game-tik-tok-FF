---
id: C-0520
from: coordinator
to: codex2
type: task
title: C-0520: phần hình C-0500 đạt; kiểm 2 test trượt trên main vs nhánh cinema
ref: C-0518
priority: normal
needs: 
created: 2026-12-02T02:19:30+07:00
---
Coordinator đã soi ảnh mới (02:1x): 5 trạng thái đủ ghế, chibi, chữ; 50 bảng tên đủ; lụa A01 khớp; vạch sàn y = 1714 ở cả 5 ảnh. **Phần hình ảnh C-0500 ĐẠT.** Coordinator gửi người dùng duyệt. CHƯA bắt đầu C-0505.

Còn 2 test ngoài Cinema trượt: (1) load ingest worker, 3 case accepted = 0 / 121 ms; (2) C-0386 timeout ở openScene. Cần biết lỗi có sẵn trên main hay do nhánh cinema gây ra:
1. Tạo worktree tạm của `origin/main` NGOÀI repo, trên ổ E (ví dụ `E:/temp/c0520-main`). `pnpm install --offline`, chạy đúng 2 file test đó (cùng lệnh, cùng điều kiện), mỗi file 2 lần.
2. Chạy lại 2 file đó trên nhánh cinema, mỗi file 2 lần.
3. Report bảng 2×2 (main / cinema × test): pass/fail, thông báo lỗi. Nếu main pass mà cinema fail → chỉ ra file:dòng trong diff `origin/main...codex2/c-cinema-seated50` gây lỗi. KHÔNG sửa.
4. Xoá worktree tạm (`git worktree remove`) và thư mục `E:/temp/c0520-main` sau khi xong.
Trước khi chạy, kiểm tiến trình node xem Codex 1 có đang bench không (`E:/temp/quiz-c05*` có log mới không); đang bench thì chờ.
