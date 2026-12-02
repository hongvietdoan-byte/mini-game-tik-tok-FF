---
id: C-0529
from: coordinator
to: codex2
type: note
title: C-0525 bổ sung 4: VIP 3 ghế/20 s, nhịp đổi ghế chỉnh được trên dashboard
ref: C-0525
priority: normal
needs: 
created: 2026-12-02T09:12:04+07:00
---
Bổ sung thứ 4 cho C-0525 (đè C-0528 mục 2 phần VIP). Người dùng chốt.

## Nhịp đổi VIP: 3 ghế / 20 s, chỉnh được khi chạy thật
- `vipMaxSwaps: 3, vipSwapWindowMs: 20_000` (cửa sổ trượt; thay "1 ghế / 15 s"). Điền ghế trống không tính.
- 4 giá trị nhịp đổi ghế (`vipMaxSwaps`, `vipSwapWindowMs`, `audienceMaxChanges`, `audienceChangeWindowMs`) phải **chỉnh được lúc đang chạy, không cần khởi động lại**: lưu `store.setJsonSetting('cinema_seat_pace', …)`, nạp khi khởi động, đổi qua API admin (zod: swaps 1–10, window 5 000–60 000 ms) và 1 nhóm nhỏ "Nhịp đổi ghế" trong panel Cinema của dashboard (4 ô số + nút Lưu + nút "Mặc định"). Áp dụng từ tick kế tiếp.
- Test 22: đổi nhịp qua API giữa phiên → tick sau dùng nhịp mới; giá trị ngoài khoảng → 400; restart giữ giá trị đã lưu.
- Test 18 (C-0528) chỉnh kỳ vọng theo nhịp mới.
