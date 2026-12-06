---
id: C-0604
from: coordinator
to: codex2
type: task
title: C-0604: MC Cinema phải bán thân như mẫu (sửa C-0599)
ref: C-0599
priority: high
needs: 
created: 2026-12-06T14:03:42+07:00
---
C-0604 — sửa C-0599: MC phải là **BÁN THÂN** như mẫu, không phải cả người (người dùng 06/12 phản hồi khi xem ảnh 5 cảnh).

Hiện trạng `f2309d89`: `.cinema-mc-avatar` 148×203 tại (896,725) dùng `McSequence` cả người + `object-fit: contain` → Kelly nhỏ, thấy cả chân. Test bbox chỉ đo khung nên không bắt được lỗi này.

Yêu cầu (đúng spec C-0599 mục MC: nguồn `mc/kelly.png` crop `[0,0,273,375]`):
1. Trong khung 148×203 chỉ hiện **phần trên của nhân vật: từ đỉnh đầu tới ngang hông**, giống `assets-local/cinema-ffa/v2-seated50/layout/mc-a-5-canh.png` (đầu chiếm ~1/2 chiều cao khung, tay chữ V thấy rõ, mép dưới khung cắt ngang người). Cách đơn giản: giữ `McSequence`, phóng ảnh theo chiều rộng khung rồi neo **top** (`object-fit: cover; object-position: center top` hoặc scale tương đương), `overflow: hidden` ở `.cinema-mc-avatar`. Không đổi box/vị trí, không sửa server/contract.
2. Đổi animation/khung hình (idle → nói) vẫn phải giữ nguyên cách cắt, không nhảy.
3. Test: thêm kiểm tra nội dung, không chỉ bbox — ví dụ tỉ lệ ảnh hiển thị: chiều cao ảnh render ≥ 1,8× chiều cao khung, hoặc mép dưới khung nằm trong nửa trên→giữa ảnh gốc. Chạy không cần env/asset ngoài git.
4. Chụp lại 5 cảnh (default + Winterlands), ghép cạnh `mc-a-5-canh.png`, **phóng to vùng MC** tự so trước khi report.
5. Commit tiếp trên nhánh `codex2/c-0599-cinema-mc-a` (merge `origin/main` mới — đã có C-0601), push, 1 report kèm đường dẫn ảnh. Coordinator chưa gộp C-0599 vào main; gộp sau khi soát lại.
