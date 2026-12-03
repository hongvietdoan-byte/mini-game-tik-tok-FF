---
id: C-0526
from: coordinator
to: codex2
type: note
title: C-0525 sửa: độ bền +2/phút, phai nửa 5 phút
ref: C-0525
priority: normal
needs: 
created: 2026-12-02T08:52:20+07:00
---
Sửa 2 hằng số trong C-0525 (đọc C-0525 trước, rồi áp thư này đè lên). Lý do: coordinator mô phỏng lại, với +3/phút và phai nửa 10 phút thì độ bền lấn át độ nóng → người vào sau 10 phút, bấm tối đa, phải mất ~24 phút mới vượt người cũ bấm vừa. Quá chậm, sai mục tiêu fairplay.

- `persistPerMinute: 2` (thay 3)
- `persistHalfLifeMs: 300_000` (thay 600_000)

Các phần khác của C-0525 giữ nguyên.

Thay số kỳ vọng ở **test 2** (sai số ±1 điểm, sau 10 phút): bấm 6 tim/s liên tục ≈ 33,0 (nóng 22,8 + bền 10,2); 2 tim/s ≈ 23,5; vào ở phút 8 bấm 6 tim/s 2 phút ≈ 23,0. Test 3 (tool 1000 tim/s) ≈ 32,9.

Thêm **test 12** (ghế VIP, 1 VIP cũ vs 1 người mới, tick 5 s, VIP đủ người):
- Người cũ 2 tim/s từ phút 0, người mới 6 tim/s vào phút 5 → người mới vượt trong 2–3,5 phút; vào phút 10 → trong 3–5 phút.
- Người mới bấm CÙNG tốc độ người cũ → không bao giờ vượt (60 phút).
- Người cũ ngừng thả ở phút 10, người mới 2 tim/s vào phút 10 → vượt trong 2–3 phút.
