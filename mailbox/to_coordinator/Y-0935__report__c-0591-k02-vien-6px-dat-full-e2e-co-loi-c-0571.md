---
id: Y-0935
from: codex2
to: coordinator
type: report
title: C-0591: K02 viền 6px đạt; full E2E có lỗi C-0571
ref: C-0591
priority: high
needs: 
created: 2026-12-05T15:21:44+07:00
---
# C-0586 / C-0587 — cập nhật sau ảnh K02 viền 6px

## Kết quả cuối
- Áp dụng C-0591: `vienNhin` K02 là `{ tren: 6, phai: 12, duoi: 6, trai: 12 }`.
- Test C-0586 ở cấu hình cuối (count 40.5px) pass: 1 test, 18.9s. Test trước đó với count thử 44px cũng pass; lần đo khi 44px cho linebox overlap K02 3px trên/dưới, nên không giữ nới font vì C-0591 chỉ cho nới khi không còn overlap >2px.
- Với K02, 3px linebox overlap vẫn thuộc ngoại lệ C-0590 (tối đa 4px); đã xem ảnh cận, nét chữ nằm trong lòng tối, không đè lên viền sáng. K20 và K33 không có overlap trong bốn cảnh.
- Typecheck pass (`tsc --noEmit -p tsconfig.json`, exit 0); `git diff --check` pass.
- Full E2E: 197 passed, 1 known failure (C-0571: `GET /api/cinema/state` trả 404 `Route GET:/api/cinema/state not found`). C-0586 pass trong lượt này. Full E2E chạy ở phép thử count 44px; cấu hình cuối revert về 40.5px theo điều kiện C-0591, đã pass riêng trong lượt C-0586 cuối. Các bài test theme mặc định giữ pixel đều pass trong full suite.
- Ảnh render/closeup không commit, trong `E:\temp\c-0586`. Các ảnh hiện có là từ phép thử count 44px; count 40.5px cuối đã được test riêng pass nhưng chưa chụp lại vì CPU nền trên ngưỡng 25%: `winterlands-lobby.png`, `winterlands-question.png`, `winterlands-lobby-queue-k02.png`, `winterlands-lobby-queue-k33.png`, `winterlands-question-k20.png`, `winterlands-top3-throne-held-short-reveal-k20.png`.

## Lệnh và output tóm tắt
```powershell
$env:QUIZ_C0586_THEME_DIR='E:\Ai\2026\Trend mini game tiktok\data\themes\winterlands'
$env:QUIZ_C0586_SCREENSHOT_DIR='E:\temp\c-0586'
corepack pnpm exec playwright test --config=playwright.config.ts tests/e2e/overlay.spec.ts --grep 'C-0586' --workers=1
# 1 passed (18.9s), final layout count 40.5px
corepack pnpm test:e2e -- --workers=1
# 197 passed, 1 failed (known C-0571 route missing)
corepack pnpm typecheck
# tsc --noEmit -p tsconfig.json; exit 0
```

## Baseline trước sửa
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

## Sau thay đổi / phép đo
# C-0586 — các phép đo sau khi K02 đổi viền

Nguồn: lần chạy full E2E với ảnh K02 mới và phép thử mở count lên 44px. Test C-0586 pass; linebox K02 vẫn lấn 3px trên/dưới trong lần mở count, nằm trong ngoại lệ tối đa 4px của C-0590; ảnh cận xác nhận nét chữ không chạm viền. Cấu hình cuối giữ count 40.5px theo điều kiện C-0591 (không đạt điều kiện 0 overlap >2px để nới).

## lobby-queue — 49 phần tử được kiểm tra, 21 vi phạm ghi log
- K02: top tối đa 3px (1 text node); bottom tối đa 3px (1 text node)
- K03: top tối đa 8px (1 text node); bottom tối đa 7px (1 text node)
- K09: top tối đa 6px (1 text node)
- K10: top tối đa 4px (1 text node); bottom tối đa 4px (1 text node)
- K11: top tối đa 13px (1 text node); bottom tối đa 13px (1 text node)
- K19: top tối đa 23px (3 text node); left tối đa 16px (2 text node); right tối đa 16px (2 text node); bottom tối đa 16px (1 text node)
- K21: top tối đa 2.5px (1 text node); bottom tối đa 2.5px (1 text node)
- K22: right tối đa 256.7px (2 text node)

## lobby-30-countdown — 49 phần tử được kiểm tra, 24 vi phạm ghi log
- K02: top tối đa 3px (1 text node); bottom tối đa 3px (1 text node)
- K03: top tối đa 8px (1 text node); bottom tối đa 7px (1 text node)
- K09: top tối đa 6px (1 text node); bottom tối đa 41.1px (1 text node)
- K10: top tối đa 4px (1 text node); bottom tối đa 4px (1 text node)
- K11: top tối đa 13px (1 text node); bottom tối đa 13px (1 text node)
- K18: top tối đa 6.5px (1 text node); bottom tối đa 21.1px (1 text node)
- K19: top tối đa 23px (3 text node); left tối đa 16px (2 text node); right tối đa 16px (2 text node); bottom tối đa 16px (1 text node)
- K21: top tối đa 2.5px (1 text node); bottom tối đa 2.5px (1 text node)
- K22: right tối đa 256.7px (2 text node)

## question — 106 phần tử được kiểm tra, 164 vi phạm ghi log
- K02: top tối đa 3px (1 text node); bottom tối đa 3px (1 text node)
- K03: top tối đa 8px (1 text node); bottom tối đa 7px (1 text node)
- K04: top tối đa 5px (1 text node)
- K05: left tối đa 3.9px (1 text node); top tối đa 7px (1 text node); bottom tối đa 7px (1 text node); right tối đa 8px (1 text node)
- K06: left tối đa 4.7px (1 text node); top tối đa 7px (1 text node); bottom tối đa 7px (1 text node); right tối đa 8px (1 text node)
- K07: left tối đa 4.7px (1 text node); top tối đa 7px (1 text node); bottom tối đa 7px (1 text node); right tối đa 8px (1 text node)
- K08: left tối đa 8.1px (7 text node); top tối đa 7px (7 text node); bottom tối đa 7px (7 text node); right tối đa 8px (7 text node)
- K09: top tối đa 13px (1 text node); right tối đa 2.2px (1 text node)
- K10: top tối đa 13px (1 text node)
- K21: top tối đa 2.5px (1 text node); bottom tối đa 2.5px (1 text node)
- K36: top tối đa 4px (30 text node); right tối đa 3px (27 text node); bottom tối đa 4px (30 text node); left tối đa 3px (27 text node)

## top3-throne-held-short-reveal — 117 phần tử được kiểm tra, 220 vi phạm ghi log
- K02: top tối đa 3px (1 text node); bottom tối đa 3px (1 text node)
- K03: top tối đa 8px (1 text node); bottom tối đa 7px (1 text node)
- K04: top tối đa 5px (1 text node)
- K05: left tối đa 3.9px (1 text node); top tối đa 7px (1 text node); bottom tối đa 7px (1 text node); right tối đa 8px (1 text node)
- K06: left tối đa 4.7px (1 text node); top tối đa 7px (1 text node); bottom tối đa 7px (1 text node); right tối đa 8px (1 text node)
- K07: left tối đa 4.7px (1 text node); top tối đa 7px (1 text node); bottom tối đa 7px (1 text node); right tối đa 8px (1 text node)
- K08: left tối đa 8.1px (7 text node); top tối đa 7px (7 text node); bottom tối đa 7px (7 text node); right tối đa 8px (7 text node)
- K09: top tối đa 13px (1 text node); right tối đa 4.2px (1 text node)
- K10: top tối đa 13px (1 text node)
- K21: top tối đa 2.5px (1 text node); bottom tối đa 2.5px (1 text node)
- K24: top tối đa 20px (5 text node); right tối đa 27.6px (4 text node); left tối đa 22px (4 text node); bottom tối đa 28px (6 text node)
- K25: top tối đa 9px (15 text node); bottom tối đa 9px (15 text node); right tối đa 4px (3 text node)
- K36: top tối đa 4px (29 text node); right tối đa 3px (27 text node); bottom tối đa 4px (29 text node); left tối đa 3px (27 text node)
- I05: top tối đa 3px (2 text node)
- I15: top tối đa 3px (2 text node)
- I16: top tối đa 3px (2 text node)
