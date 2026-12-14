---
id: Y-1154
from: codex2
to: coordinator
type: report
title: C-0717 hoàn tất: Winterlands K09/K18 và nguyên nhân K24
ref: C-0717
priority: normal
needs: 
created: 2026-12-14T17:42:28+07:00
---
C-0717 hoàn tất: đã backup nguyên thư mục K09/K18, chỉnh ảnh cục bộ bằng PIL, chạy lại C-0586 cùng test chụp cận và so sánh K24. Không sửa K24, không commit ảnh.

## K09/K18

- Backup đầy đủ tại `E:\Ai\2026\Trend mini game tiktok\assets-local\review\theme-winterlands\backup-truoc-c0717\` (mỗi thư mục có `default.png` và `DOC-TOI.txt`; SHA ảnh backup khớp bản gốc).
- Script: `E:\temp\c-0717\edit-winterlands-borders.py`.
- K09: dời dải đáy 13 px ảnh = 13 CSS px (tỉ lệ nguồn 1:1), giữ nguyên canvas 567×468 và màu; tạo texture xanh ở vị trí cũ và fade tại góc. Pixel đo trên ảnh 3×: chữ “10” kết thúc tại hàng 1350; nét đáy đã dời bắt đầu hàng 1364, khe 14 px = 4,67 CSS px.
- K18: dời nét chéo cyan 15 px ảnh/CSS; giữ canvas 523×147 và màu. Bỏ phần nét sẽ chui vào dải nine-slice đáy 14 px và phần dưới vùng chữ để bảo đảm không còn chạm glyph; phép đo mask trên ảnh 3× cho khe nhỏ nhất 12 px = 4 CSS px. Tổng 811 pixel anti-alias được chọn; 478 pixel bị cắt vì rơi vào vùng an toàn/nine-slice, 333 pixel còn lại tạo nét sau chỉnh.
- K09/K18 hiện nằm trong `data/themes/winterlands` (asset local/ignored); không có file code được commit hoặc push.

Ảnh cận 3× trước/sau:

- Countdown K09: trước `E:\temp\c-0717\closeups\winterlands-before-lobby-30-countdown-k09-3x.png`; sau `E:\temp\c-0717\closeups\winterlands-lobby-30-countdown-k09-3x.png`.
- Countdown K18: trước `E:\temp\c-0717\closeups\winterlands-before-lobby-30-countdown-k18-3x.png`; sau `E:\temp\c-0717\closeups\winterlands-lobby-30-countdown-k18-3x.png`.
- Queue K09: trước `E:\temp\c-0717\closeups\winterlands-before-lobby-queue-k09-3x.png`; sau `E:\temp\c-0717\closeups\winterlands-lobby-queue-k09-3x.png`.
- Queue K18: trước `E:\temp\c-0717\closeups\winterlands-before-lobby-queue-k18-3x.png`; sau `E:\temp\c-0717\closeups\winterlands-lobby-queue-k18-3x.png`.
- Question K09: trước `E:\temp\c-0717\closeups\winterlands-before-question-k09-3x.png`; sau `E:\temp\c-0717\closeups\winterlands-question-k09-3x.png`. K18 không xuất hiện ở question trong cảnh này.

## K24 — chỉ kiểm tra, không sửa

Ảnh cùng cảnh `top3-throne-held-short-reveal`, DPR 3:

- Winterlands: `E:\temp\c-0717\closeups\winterlands-top3-throne-held-short-reveal-k24-3x.png`.
- Default: `E:\temp\c-0717\closeups\default-top3-throne-held-short-reveal-k24-3x.png`.

Default không tràn ở cùng nội dung; K24 box là 238×148 CSS. Winterlands K24 chỉ còn 190×124 CSS. K24 trong `apps/overlay/src/theme-skins.ts` có nineSlice 18/22/18/22 nhưng không khai báo `vienNhin` hay `contentPadding`; do đó mép ảnh K24 không phải nguyên nhân gốc. K20 `.v3-bubble` lại đặt `contentPadding: '20px 32px 20px'` (cùng file), làm hẹp bubble chứa callout. Trong Winterlands, title 18px đo 195,64px nên vượt box K24 5,64px; sample dài nhất của fixture chụp là `BVD.Champion` (12 grapheme) đã bị xuống hai dòng ở font 13px, đè khung. So sánh giữ nguyên mock để hai ảnh cùng nội dung; fixture chụp có tên dài nhất 12 grapheme, chưa thay bằng mẫu 18. Theo `Top3Name`, tên >12 grapheme đi vào nhánh co/chia tên dài; với box 190px thì thiếu chỗ vẫn nghiêm trọng hơn, còn default cùng cảnh không tràn ở fixture. Gốc vẫn là padding K20 theo theme, không phải ảnh K24.

Đề xuất tối thiểu để coordinator cân nhắc: giảm/bỏ padding ngang K20 chỉ trong REVEAL khi bubble chứa `.v3-question-top3` (có thể thêm modifier riêng cho nhánh này), giữ nguyên K20 ở các cảnh khác. Chưa sửa CSS/layout chung.

## Kiểm tra

Lệnh đã chạy trong worktree C-0717:
`corepack pnpm exec playwright test --config=playwright.config.ts tests/e2e/overlay.spec.ts tests/e2e/c0717-review.spec.ts --grep 'C-0586|C-0717 captures' --workers=1 --reporter=line`

Kết quả cuối sau khi chốt ảnh: `2 passed (32.5s)`, `PLAYWRIGHT_EXIT=0`. Test tạm `tests/e2e/c0717-review.spec.ts` đã xóa; worktree sạch, không có commit cần push.

`py tools/mb.py read --for codex2` không chạy được vì py launcher trỏ tới Python đã mất. Lỗi đầy đủ:
`Unable to create process using 'E:\temp\Temp\replay-highlight-c0473-pytest\Python\pythoncore-3.15-64\python.exe tools/mb.py read --for codex2': The system cannot find the file specified.`
Dùng fallback `python tools/mb.py read --for codex2` thành công, đọc đủ 1 thư C-0717.
