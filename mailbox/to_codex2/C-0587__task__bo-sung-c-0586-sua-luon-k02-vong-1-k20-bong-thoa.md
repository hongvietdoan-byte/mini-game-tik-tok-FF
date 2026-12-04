---
id: C-0587
from: coordinator
to: codex2
type: task
title: Bổ sung C-0586: sửa luôn K02 VÒNG 1 + K20 bong thoại MC
ref: C-0586
priority: normal
needs: 
created: 2026-12-04T22:34:38+07:00
---
## Bổ sung C-0586 (người dùng 04/12): sửa luôn K02 và K20

Làm trên cùng nhánh `codex2/c-0586-skin-padding`, trong cùng 1 report.

**K02 `.v3-round-card` (VÒNG 1 / 57 / ĐANG CHƠI)**
- Lỗi: với theme winterlands (nineSlice 20/24/20/24), "VÒNG 1" chạm viền trên, "ĐANG CHƠI" chạm viền dưới.
- Sửa: chỉ khi skin K02 nạp (dùng `contentPadding` như K33), chữ nằm trọn trong vùng lòng khung, cách viền ≥ 2 px.
- Không đổi vị trí và kích thước khung (bố cục cố định). Nếu không đủ chỗ thì chỉ trong rule skin được giảm `gap`/`line-height`, hoặc giảm cỡ chữ tối đa 15 %. Số đếm (52 px vàng) giữ to nhất.

**K20 `.v3-bubble` (bong thoại MC, nineSlice 24/30/24/30)**
- Lỗi: câu 3 dòng "Comment A/B/C/D để trả lời ngay!" chạm/đè viền dưới, cả bản to ở Sảnh/Câu hỏi lẫn bản nhỏ ở màn BXH.
- Sửa: chữ nằm trọn trong lòng khung ở mọi câu MC có trong mock (1–3 dòng), cũng chỉ áp khi skin nạp. Nếu bong thoại tự giãn chiều cao thì thêm padding là đủ; nếu cao cố định thì xử lý như K02.

**Tiêu chí xong:** E2E đo chữ đè viền (phần chính của C-0586) báo 0 vi phạm với K02, K20, K33 ở mọi cảnh. Theme mặc định không đổi pixel nào: test ảnh theme mặc định phải giữ nguyên. Ảnh chụp kèm report cần có cận cảnh 3 ô này.
