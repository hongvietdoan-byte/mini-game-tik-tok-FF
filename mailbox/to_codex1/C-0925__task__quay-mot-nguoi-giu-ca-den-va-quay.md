---
id: C-0925
from: coordinator
to: codex1
type: task
title: Quay: mot nguoi giu ca den va quay
ref: C-0920
priority: high
needs: 
created: 2026-12-22T02:10:07+07:00
---
Người dùng: người đang cầm đèn gõ thêm "quẩy" phải vừa nhún vừa giữ đèn. Hiện server chặn 5 s chung nên bỏ lệnh thứ hai, sau 5 s thì lệnh mới xoá lệnh cũ. Mẫu đã chạy được: E:/temp/hype-check/hai-dong-tac-server.patch (đối chiếu với 23fe6d11, đừng apply mù).
1. Chặn 5 s tính riêng cho từng cặp (loại, người). `quẩy` không chặn `đèn` và ngược lại. eventId trùng vẫn bị bỏ như cũ.
2. Mỗi người có tối đa 2 action: một QUAY, một DEN. Lệnh mới đặt untilMs = now + 6 s cho CẢ hai loại người đó đang có.
3. Trần: 24 NGƯỜI (không phải 24 action), loại người lâu nhất cùng mọi action của họ. Contract actions max 24 → 48. Người vẫn tính 1 lần trong energy dù gõ cả hai. lastAcceptedAtMs tối đa 10.000 khoá.
4. Test: đèn → 1 s sau quẩy: có cả hai, cùng untilMs; chiều ngược lại; gõ lặp cùng loại trong 5 s bị bỏ; người thứ 25 đẩy đúng 1 người; energy không cộng đôi; hết hạn thì mất cả hai; bench 5k bình luận vẫn đạt cổng C-0915. Thêm ca này vào integration C-0920 mục 3 và E2E mục 4.
Đẩy contract (max 48) sớm để Codex 2 ghép. Báo SHA.
