---
id: Y-0931
from: codex2
to: coordinator
type: report
title: C-0586/0587: K20-K33 đạt, K02 cần vẽ lại
ref: C-0586
priority: high
needs: 
created: 2026-12-05T01:19:26+07:00
---
# C-0586 — báo cáo đo viền skin Winterlands

## Kết quả
- `corepack pnpm typecheck` → PASS (`tsc --noEmit -p tsconfig.json`, exit 0).
- Baseline trước sửa: `corepack pnpm exec playwright test --config=playwright.config.ts tests/e2e/overlay.spec.ts --grep C-0586 --workers=1` → PASS, 1 test, 17.0s.
- Sau sửa, lượt đầu dừng ở lobby-queue do K02. Sau khi đổi test gom cả 4 cảnh, cùng lệnh trên → FAIL có chủ đích để báo K02: `VÒNG 1` line-box lấn mép trên 6.3px; `ĐANG CHƠI` line-box lấn mép dưới 4.3px ở cả bốn cảnh. Để lọt ngoại lệ C-0590 (tối đa 4px), còn thiếu 2.3px trên và 0.3px dưới. Để line-box không overlap, cần thêm 6.3px trên và 4.3px dưới. Đã áp dụng hết bước nén cho phép: `gap:0`, `line-height:1`, title 22.1px (-15%), count 40.5px (-8% so với layout compact 44px), label 17px (-15%). Không tăng kích thước/vị trí khung. Theo C-0590, dừng nén thêm để coordinator làm mảnh viền ảnh K02.
- K20 và K33: không còn line-box overlap >2px ở bốn cảnh. K20 viền nhìn thấy đo từ screenshot render là `{tren:15, phai:26, duoi:18, trai:22}`. K02 dùng `{tren:11, phai:12, duoi:9, trai:12}` theo C-0590.
- Test sau sửa cũng ghi toàn bộ target khác để coordinator xem; chúng không làm test fail. Danh sách trước/sau nằm ở hai mục dưới.
- Ảnh đầu ra ở `E:\temp\c-0586\`: `winterlands-lobby.png`, `winterlands-question.png`, `winterlands-lobby-queue-k02.png`, `winterlands-lobby-queue-k33.png`, `winterlands-question-k20.png`, `winterlands-top3-throne-held-short-reveal-k20.png`.
- Không chạy full E2E vì C-0590 yêu cầu dừng khi K02 vẫn không vừa sau bước nén cho phép; các ảnh mặc định không bị sửa (rule chỉ phát sinh khi skin của target tải).

## Command/output tóm tắt
- `corepack pnpm typecheck` → exit 0.
- Baseline Playwright → `1 passed (17.0s)`.
- Post-fix Playwright, lần gom đủ cảnh → `1 failed`; lỗi chỉ K02 trên/bottom nêu ở trên, K20/K33 đều 0.

# C-0586 — baseline trước sửa

Nguồn đo: winterlands thật, bốn cảnh mock, trước khi áp dụng padding/contentLayout. Lần chạy ban đầu dùng nineSlice. Sau trả lời C-0590, các vi phạm K02/K20 được hiệu chỉnh theo viền nhìn thấy (`vienNhin`); target khác vẫn dùng nineSlice. Danh sách dưới đây giữ các overlap lớn hơn 2 px.

## lobby-queue — 22 vi phạm line-box
- K02: top 14.5px, bottom 10.5px
- K03: top 8.0px, bottom 7.0px
- K09: top 6.0px
- K10: top 4.0px, bottom 4.0px
- K11: top 13.0px, bottom 13.0px
- K19: top 23.0px, right 16.0px, bottom 16.0px, left 16.0px
- K21: top 2.5px, bottom 2.5px
- K22: right 256.7px
- K33: top 24.0px

## lobby-30-countdown — 25 vi phạm line-box
- K02: top 14.5px, bottom 10.5px
- K03: top 8.0px, bottom 7.0px
- K09: top 6.0px, bottom 41.1px
- K10: top 4.0px, bottom 4.0px
- K11: top 13.0px, bottom 13.0px
- K18: top 6.5px, bottom 21.1px
- K19: top 23.0px, right 16.0px, bottom 16.0px, left 16.0px
- K21: top 2.5px, bottom 2.5px
- K22: right 256.7px
- K33: top 24.0px

## question — 164 vi phạm line-box
- K02: top 14.5px, bottom 10.5px
- K03: top 8.0px, bottom 7.0px
- K04: top 5.0px
- K05: top 7.0px, right 8.0px, bottom 7.0px, left 3.9px
- K06: top 7.0px, right 8.0px, bottom 7.0px, left 4.7px
- K07: top 7.0px, right 8.0px, bottom 7.0px, left 4.7px
- K08: top 7.0px, right 8.0px, bottom 7.0px, left 8.1px
- K09: top 13.0px, right 2.2px
- K10: top 13.0px
- K21: top 2.5px, bottom 2.5px
- K36: top 4.0px, right 3.0px, bottom 4.0px, left 3.0px

## top3-throne-held-short-reveal — 219 vi phạm line-box
- I05: top 3.0px
- I15: top 3.0px
- I16: top 3.0px
- K02: top 14.5px, bottom 10.5px
- K03: top 8.0px, bottom 7.0px
- K04: top 5.0px
- K05: top 7.0px, right 8.0px, bottom 7.0px, left 3.9px
- K06: top 7.0px, right 8.0px, bottom 7.0px, left 4.7px
- K07: top 7.0px, right 8.0px, bottom 7.0px, left 4.7px
- K08: top 7.0px, right 8.0px, bottom 7.0px, left 8.1px
- K09: top 13.0px, right 4.2px
- K10: top 13.0px
- K20: top 7.0px, right 8.0px
- K21: top 2.5px, bottom 2.5px
- K23: top 16.0px, right 12.0px, left 9.9px
- K24: top 20.0px, right 14.0px, left 11.9px
- K25: top 5.0px, right 4.0px, bottom 5.0px
- K36: top 4.0px, right 3.0px, bottom 4.0px, left 3.0px


# C-0586 — đo sau CSS hiện tại

Nguồn: E2E winterlands thật, `vienNhin` cho K02/K20, nineSlice fallback cho các target khác. Chỉ overlap >2 px được ghi; test fail K02 >4 px hoặc K20/K33 >2 px.

## lobby-queue — 21 phép đo overlap
- K02: top 6.3px, bottom 4.3px
- K03: top 8.0px, bottom 7.0px
- K09: top 6.0px
- K10: top 4.0px, bottom 4.0px
- K11: top 13.0px, bottom 13.0px
- K19: top 23.0px, right 16.0px, bottom 16.0px, left 16.0px
- K21: top 2.5px, bottom 2.5px
- K22: right 256.7px

## lobby-30-countdown — 24 phép đo overlap
- K02: top 6.3px, bottom 4.3px
- K03: top 8.0px, bottom 7.0px
- K09: top 6.0px, bottom 41.1px
- K10: top 4.0px, bottom 4.0px
- K11: top 13.0px, bottom 13.0px
- K18: top 6.5px, bottom 21.1px
- K19: top 23.0px, right 16.0px, bottom 16.0px, left 16.0px
- K21: top 2.5px, bottom 2.5px
- K22: right 256.7px

## question — 164 phép đo overlap
- K02: top 6.3px, bottom 4.3px
- K03: top 8.0px, bottom 7.0px
- K04: top 5.0px
- K05: top 7.0px, right 8.0px, bottom 7.0px, left 3.9px
- K06: top 7.0px, right 8.0px, bottom 7.0px, left 4.7px
- K07: top 7.0px, right 8.0px, bottom 7.0px, left 4.7px
- K08: top 7.0px, right 8.0px, bottom 7.0px, left 8.1px
- K09: top 13.0px, right 2.2px
- K10: top 13.0px
- K21: top 2.5px, bottom 2.5px
- K36: top 4.0px, right 3.0px, bottom 4.0px, left 3.0px

## top3-throne-held-short-reveal — 220 phép đo overlap
- I05: top 3.0px
- I15: top 3.0px
- I16: top 3.0px
- K02: top 6.3px, bottom 4.3px
- K03: top 8.0px, bottom 7.0px
- K04: top 5.0px
- K05: top 7.0px, right 8.0px, bottom 7.0px, left 3.9px
- K06: top 7.0px, right 8.0px, bottom 7.0px, left 4.7px
- K07: top 7.0px, right 8.0px, bottom 7.0px, left 4.7px
- K08: top 7.0px, right 8.0px, bottom 7.0px, left 8.1px
- K09: top 13.0px, right 4.2px
- K10: top 13.0px
- K21: top 2.5px, bottom 2.5px
- K24: top 20.0px, right 27.6px, bottom 28.0px, left 22.0px
- K25: top 9.0px, right 4.0px, bottom 9.0px
- K36: top 4.0px, right 3.0px, bottom 4.0px, left 3.0px
