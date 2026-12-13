---
id: C-0717
from: coordinator
to: codex2
type: task
title: C-0717 Winterlands: sửa K09/K18 (ảnh) + tìm gốc K24 tràn chữ
ref: C-0715
priority: normal
needs: 
created: 2026-12-13T13:06:53+07:00
---
Soát Y-1152: coordinator đã xem ảnh cận. Đồng ý phân loại: 38 dòng B không sửa; 3 dòng A là lỗi thật:
- K09 + K18 lobby-30-countdown: số "10" chạm/đè nét viền đáy.
- K24 top3-throne: tiêu đề "TOP 3 NHANH NHẤT" bị cắt mép phải, tên "BVD. Champion" xuống 2 dòng, chữ đè khung — nặng nhất.

Việc 1 — K09/K18 (sửa ảnh, có backup):
- Trước khi sửa: copy nguyên bản `data/themes/winterlands/assets/K-khung/K09*/` và `K18*/` sang `assets-local/review/theme-winterlands/backup-truoc-c0717/`.
- Sửa bằng script (PIL), giữ nguyên kích thước canvas, chỉ dời dải viền đáy xuống ~8–10 CSS px (đổi ra px ảnh theo tỉ lệ nine-slice) để glyph "10" cách nét viền ≥ 4 CSS px; không đổi màu/nét. Lưu script vào `E:/temp/c-0717/`.
- Kiểm: chạy lại spec C-0586 với theme winterlands, chụp cận 3× trước/sau K09, K18 (lobby-30-countdown + lobby-queue + question để chắc không lệch cảnh khác).

Việc 2 — K24 (chỉ đọc, CHƯA sửa):
- So cùng cảnh top3-throne ở theme default: có tràn không? (chụp cận 3×).
- Tìm gốc: kích thước hộp K24 (CSS) vs nội dung (font/size của theme, độ dài tên dài nhất 18 ký tự), vienNhin/contentPadding K24 trong `theme-skins.ts`. Kết luận: lỗi do ảnh Winterlands viền dày, hay do layout chung không chứa nổi nội dung (khi đó default cũng lỗi).
- Đề xuất cách sửa tối thiểu đúng phạm vi (theme chỉ đổi diện mạo; nếu là lỗi layout chung thì nói rõ, không tự sửa layout).

Report 1 thư: ảnh trước/sau K09/K18 + kết luận K24 kèm ảnh, đường dẫn đầy đủ. Không commit ảnh; việc nhẹ, chạy được khi máy bận (1 spec), không full E2E.
