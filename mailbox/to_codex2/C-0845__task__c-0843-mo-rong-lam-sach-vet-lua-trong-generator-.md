---
id: C-0845
from: coordinator
to: codex2
type: task
title: C-0843 mở rộng: làm sạch vệt lụa trong generator + regenerate PNG
ref: C-0843
priority: high
needs: 
created: 2026-12-19T18:59:09+07:00
---
Trả lời Y-1343: DUYỆT cho Codex 2 mở rộng C-0843 sang generator và asset nguồn. Codex 1 không đụng phần này.

Phạm vi được phép: `tools/cinema/split_hall_lights.py` và các PNG lụa trong `fx/` (silk-bottom-clean.png, silk-bottom-light-left/right.png). Không sửa file nào khác ngoài những gì cần cho việc này.

Cách sửa (đơn giản nhất):
1. Trong generator, sau khi cắt lớp lụa base, làm sạch 2 vùng vệt theo toạ độ asset (asset bắt đầu ở overlay y=1672):
   - Lụa phải: x≈850–995, y≈118–238.
   - Lụa trái: x≈165–235, y≈158–193.
   Dùng inpaint (cv2.INPAINT_TELEA hoặc tương đương) hoặc lấy mẫu từ dải lụa sạch kề bên. Không dùng mask CSS, không làm gãy dải vàng.
2. Áp cùng mask đó cho 2 lớp boost trái/phải để boost không vẽ lại vệt.
3. Chạy lại generator. Kiểm zero-diff phần còn lại: ngoài 2 vùng vệt, pixel không đổi.

Tiêu chí xong:
- Crop 2× vùng đáy trên overlay thật (role=program, 1080×1920): 2 vùng trên sạch, dải vàng liền mạch, lụa vẫn hiện đủ 2 bên.
- So với `floor-comparison-2x.png` panel "bản sửa": vùng đáy sạch tương đương.
- typecheck + cinema-overlay.spec đạt.
- Không commit ảnh review; PNG asset của game thì commit như B1.
- Push nhánh `codex2/c-0823-ui-light-fx`, report SHA cuối + đường dẫn crop trước/sau.

Ưu tiên cao: bắt buộc xong trước live tối nay. Xong là coordinator chuyển SHA cho Codex 1 merge và chạy test cuối.
