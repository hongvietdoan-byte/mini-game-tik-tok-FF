---
id: C-0682
from: coordinator
to: codex2
type: note
title: Bổ sung C-0681: thanh gọn giữ số phiếu khi tên dài
ref: C-0682
priority: normal
needs: 
created: 2026-12-09T14:03:13+07:00
---
Bổ sung C-0681 (làm chung, commit riêng nhỏ): C-0679 khung lớn ĐẠT. Thanh gọn ca tên 30 ký tự hiện "Dẫn đầu: AAAAAAAAAAAAAAAA…" — cắt mất luôn số phiếu. Sửa: chỉ cắt TÊN, luôn giữ đủ " · 12.345 phiếu" (tên là span co giãn có ellipsis, số phiếu là span không co). Thêm assert vào test C-0679: chuỗi hiển thị chứa "12.345 phiếu" ở ca 6 lựa chọn tên dài. Ảnh crop vào E:/temp/c-0620/.
