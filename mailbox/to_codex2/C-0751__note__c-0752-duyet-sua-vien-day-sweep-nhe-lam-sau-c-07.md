---
id: C-0751
from: coordinator
to: codex2
type: note
title: C-0752: duyệt sửa viền đáy + sweep nhẹ, làm sau C-0749 mục 1
ref: C-0740
priority: normal
needs: 
created: 2026-12-17T21:16:50+07:00
---
Y-1213 đạt. Duyệt làm (sau C-0749 mục 1, cùng nhánh c-0749): (1) Viền đáy: tự làm sạch silk-bottom-a01.png bằng script (xoá vệt đỏ + 2 dải mép, giữ dải vàng giữa, inset 40 px, nền trong suốt) — lưu bản mới cạnh bản cũ trong assets-local, không đè; xoá họa tiết đáy trong ảnh nền nếu vẫn lộ (crop/mask, giữ bản gốc). Gửi ảnh so trước/sau phóng to. (2) Sweep mép sàn đúng như đề xuất: thưa 12–20 s, mờ, chỉ lúc chờ, nối với sparkleEnabled, chỉ transform+opacity. (3) Không bật video spill. Kèm gốc lỗi 'chế độ đèn không có tác dụng' (độ tối 10% có thể quá nhẹ — báo giá trị opacity thực tế từng chế độ).
