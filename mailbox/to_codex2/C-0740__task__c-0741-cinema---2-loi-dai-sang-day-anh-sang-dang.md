---
id: C-0740
from: coordinator
to: codex2
type: task
title: C-0741: Cinema - 2 lỗi dải sáng đáy + ánh sáng đang là ảnh tĩnh (chỉ đọc, đang live)
ref: 
priority: normal
needs: 
created: 2026-12-17T20:30:23+07:00
---
**Người dùng ĐANG LIVE Cinema (8787 đang mở).** Trong lúc live: chỉ đọc code + file ảnh trên đĩa; KHÔNG mở trình duyệt/headless tới 8787, KHÔNG chạy E2E/build, KHÔNG sửa checkout chính. Làm trong worktree riêng từ origin/main.

Ảnh người dùng chụp phần dưới cùng sân khấu Cinema: `E:\temp\c-0741\user-bottom-cinema.png` (2 dải sáng vàng chéo hai bên dưới đáy, một vệt đỏ mảnh bên trái, hàng ghế mờ phía sau).
Người dùng nói: (1) có 2 lỗi ở viền ánh sáng phần dưới cùng Cinema; (2) các chỗ còn lại chưa có hiệu ứng ánh sáng thật, đều chỉ là ảnh tĩnh.

## Bước A — tìm gốc (report trước, chưa sửa)
1. Hai dải sáng vàng + vệt đỏ đến từ đâu: ảnh nền/ảnh khung (đường dẫn file cụ thể trong assets-local hoặc apps/overlay/public), hay CSS/FX trong `apps/overlay/src/cinema/*`. Ghi file:dòng nơi được vẽ, toạ độ/kích thước trong khung 1080×1920.
2. Vì sao trông lỗi: bị cắt ở mép đáy/mép ngang, đè lên ghế/sàn, lệch tâm, vệt đỏ lạc. Cắt ảnh cận từ file nguồn (không chụp live) để chỉ ra đúng chỗ, lưu `E:\temp\c-0741\`.
3. Liệt kê mọi "hiệu ứng ánh sáng" hiện có trong Cinema (đèn sân khấu, viền màn chiếu, bậc ghế glow `cinema.css:147`, lấp lánh…): cái nào là ảnh tĩnh, cái nào CSS/animation, cái nào đang tắt.

## Bước B — đề xuất (chưa làm)
Cách sửa tối thiểu cho 2 lỗi viền, và phương án ánh sáng "thật" (lớp CSS/canvas nhẹ: quét sáng chậm, nhấp nháy mềm) theo quy tắc: hiệu ứng mềm, thưa, không chạy liên tục gây khó chịu, không tốn CPU (máy đang live + OBS). Mỗi phương án: file sẽ sửa, chi phí CPU ước tính, có/không cần ảnh mới.

Report Bước A+B một thư. Coordinator duyệt rồi mới sửa; mọi chạy thử/chụp ảnh để sau khi live xong.
