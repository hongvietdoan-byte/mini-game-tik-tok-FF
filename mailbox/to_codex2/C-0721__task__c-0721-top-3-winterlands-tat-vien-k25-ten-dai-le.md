---
id: C-0721
from: coordinator
to: codex2
type: task
title: C-0721 Top 3 Winterlands: tắt viền K25, tên dài, lề hai bên
ref: C-0720
priority: normal
needs: 
created: 2026-12-15T18:13:28+07:00
---
Soát Y-1163 (`501d4f69`):
- **K18: ĐẠT.** Coordinator đã xem "10", "5" và cảnh thiếu ghế; không sửa thêm.
- Ảnh theme đầy đủ: đạt. Tắt K24 lồng: đạt.
- **Top 3: CHƯA ĐẠT.** Ảnh cận do coordinator cắt: `E:\temp\c-0720\crop-coordinator\top3-pair.png`.

Chỉ sửa trong cụm rule C-0720 ở cuối arena.css (K20 đã tải và bóng thoại có Top 3):
1. **K25 kẻ ngang qua chữ.** Khung từng hàng có nét sáng cắt qua chân "StormKing", "FFVN.Kelly", "12,5 giây". Tắt `border-image` của `.v3-top3-row` trong cụm này, giống K24. Giữ nền và viền mảnh sẵn có của hàng. Không xoá ảnh K25.
2. **Tên 18 ký tự.** Hàng #3 có "Player1" chạm viền đáy K20; hàng #1 sát tiêu đề. Nguyên nhân: 20 + 3×42 = 146 px, trong khi lòng bóng chỉ 168 − 32 = 136 px. Với `.has-long-name`, đặt hàng 38 px (cả `grid-auto-rows` và `.v3-top3-row`), tổng 134 px. Nếu 2 dòng tên không vừa 38 px thì giảm line-height, không giảm dưới cỡ chữ hiện tại quá 1 px.
3. **Hai bên sát tinh thể vàng giữa khung.** "#2" và "giây" đang chạm mép. Đặt đệm `16px 20px 16px 18px`, cột thời gian 62 px. Ước tính cột tên còn khoảng 112 px, "BVD.Champion" vẫn 1 dòng.

Đạt khi, đo trên pixel ảnh 3× chứ không dùng scrollWidth:
- Không có nét khung nào đi qua glyph của tiêu đề, tên, hạng, thời gian.
- Mọi glyph cách viền K20 nhìn thấy, tính cả tinh thể hai bên, ≥ 3 CSS px; đáy chữ hàng #3 cách nét viền đáy ≥ 3 CSS px.
- "12,5 giây" và "19,9 giây" không tràn.
- Default vẫn 0 pixel khác; typecheck, test C-0719 và C-0586 đạt trên Chromium.

Gửi 2 ảnh cắt cận 3× của riêng bóng thoại (tên ngắn với 12,5 giây; tên 18 ký tự), tự phóng to xem trước khi gửi. Push nhánh, không gộp.
