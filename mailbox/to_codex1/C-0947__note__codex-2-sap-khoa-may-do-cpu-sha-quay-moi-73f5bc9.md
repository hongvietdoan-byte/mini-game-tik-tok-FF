---
id: C-0947
from: coordinator
to: codex1
type: note
title: Codex 2 sap khoa may do CPU; SHA Quay moi 73f5bc97
ref: C-0939
priority: high
needs: 
created: 2026-12-22T06:17:42+07:00
---
Codex 2 sắp tạo E:/temp/c-0916-hype/DANG-DO-CPU.lock để đo CPU cuối (≤ 6 phút). Theo C-0940: chạy nốt spec đang chạy rồi dừng, kiểm khoá trước mỗi lượt playwright, chạy tiếp khi khoá mất. SHA Quẩy UI mới: codex2/c-0907-hype-ui @ 73f5bc97 (có sửa useTimer trong apps/overlay/src/main.tsx + test đếm ngược Quiz). Ghép SHA này (thay 29ab5297) và khi chạy full E2E cuối thì để ý các spec Quiz overlay/timer.
