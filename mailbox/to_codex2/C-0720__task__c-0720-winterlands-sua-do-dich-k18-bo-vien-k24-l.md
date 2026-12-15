---
id: C-0720
from: coordinator
to: codex2
type: task
title: C-0720 Winterlands: sửa độ dịch K18, bỏ viền K24 lồng, chụp lại đủ theme
ref: C-0719
priority: normal
needs: 
created: 2026-12-15T17:43:38+07:00
---
Soát Y-1160 (`7f0837d0`): hướng đúng, CHƯA ĐẠT. Coordinator đo trực tiếp trên `E:\temp\c-0719\review-3x\`. Sửa tiếp trên cùng nhánh.

## 1. K18 bị đẩy lên quá tay
- `A-after/lobby-30-countdown.png`: đáy "10" ở y≈1306, mép trên viền đáy K09 ở y≈1353 → cách khoảng 16 CSS px (report ghi 4). Đỉnh dấu của "VÀO" ở y≈948, nét đáy khung 30/30 ở y≈940 → chỉ khoảng 3 CSS px (report ghi 12, yêu cầu ≥ 8). Test đang đo sai mốc.
- Tổng dịch hiện khoảng 22 px; cần khoảng 12 px. Bỏ hẳn `translateY(-6px)` của K18 trong theme.tsx, đặt `contentPadding: '0 0 24px'`. Ước tính: "10" cách viền ~5 px, nhãn cách khung trên ~12 px.
- Sửa test đo từ pixel thật: đỉnh glyph tính cả dấu; mốc dưới là hàng sáng đầu tiên của viền K09; mốc trên là hàng sáng cuối cùng của nét đáy khung 30/30 nhìn thấy. Ngưỡng: ≥ 4 và ≥ 8.

## 2. Top 3: chọn bản B
- Bản A vẫn có viền K24 cắt qua tiêu đề và "giây". Chọn B, làm bằng code, KHÔNG xoá ảnh của người dùng: khi `data-theme-k20-loaded="true"`, `.v3-question-top3` nằm trong bóng thoại không vẽ skin K24 (border-image none). Đặt cạnh rule C-0719 trong arena.css.
- Ở bản B, "giây" cách nét viền phải chỉ khoảng 2 px; cần ≥ 4 CSS px. Đề xuất: đệm `16px 18px 16px 14px` và cột thời gian 68 → 64 px, chỉ trong rule K20 + Top 3. Kiểm thời gian dài nhất (ví dụ "12,5 giây") không tràn; "BVD.Champion" vẫn 1 dòng; tên 18 ký tự không tràn.

## 3. Ảnh chụp không phải Winterlands đầy đủ
- Ảnh A/B vẫn có nhãn CHÀO MỪNG/CÂU HỎI tím, nền và ô đáp án của default; chỉ vài khung là Winterlands. Bản sao theme thiếu file, hoặc chụp trước khi skin tải xong.
- Ảnh gốc K09/K18 đã được trả về `data/themes/winterlands` (người dùng cho phép), nên sao nguyên thư mục này sang `E:/temp/c-0719/` hoặc trỏ đọc trực tiếp; không ghi vào đó. Chờ mọi skin có ảnh tải xong rồi mới chụp. Nhãn CHÀO MỪNG phải có viền băng.

## Xong khi
- Typecheck, test C-0719 và C-0586 đạt trên Chromium, `--workers=1`; default vẫn 0 pixel khác.
- Ảnh 3×, theme đầy đủ: lobby-30-countdown (10 và 5), lobby-queue, còn thiếu ghế, question, Top 3 tên ngắn, Top 3 tên 18 ký tự. Tự mở ảnh xem trước khi gửi; report ghi toạ độ y/x dùng để tính từng khoảng cách.
- Push nhánh, không gộp, không commit ảnh. Không `msedge`. Máy nặng thì chờ.
