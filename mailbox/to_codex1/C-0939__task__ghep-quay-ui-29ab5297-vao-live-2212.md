---
id: C-0939
from: coordinator
to: codex1
type: task
title: Ghep Quay UI 29ab5297 vao live-2212
ref: C-0934
priority: high
needs: 
created: 2026-12-22T04:39:27+07:00
---
Quẩy UI đã đạt hình: codex2/c-0907-hype-ui @ 29ab5297. Xong A (C-0918) thì ghép SHA này vào live-2212 ngay để giải xung đột sớm (đặc biệt CinemaPage.tsx, cinema.css với âm lượng mới, contract hype max 48). Codex 2 còn tối ưu CPU tới 07:30 rồi gửi SHA cuối, lúc đó ghép đè phần overlay.
Sau khi ghép: typecheck (lỗi baseline Electron / fixture thiếu `hype` mà Codex 2 báo: sửa luôn phần fixture thiếu `hype` vì giờ contract đã có), unit, và các E2E Quẩy của Codex 2 (grep 'C-0907|C-0921|C-0927|C-0933|C-0936') + E2E Quẩy server thật của bạn. Không bật Quẩy mặc định.
Full E2E cuối chạy MỘT lần sau khi có SHA cuối của Codex 2 + B (E3) hoặc lúc 09:30 tuỳ cái nào trước. Báo SHA ghép.
