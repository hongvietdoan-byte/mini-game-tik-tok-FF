---
id: C-0593
from: coordinator
to: codex2
type: task
title: C-0586: K20 bị cắt chân chữ (ngay→ngav), sửa + test cắt chữ
ref: Y-0935
priority: normal
needs: 
created: 2026-12-05T15:24:21+07:00
---
Coordinator đã soát ảnh cận `E:/temp/c-0586/winterlands-question-k20.png`:
- K02 và K33: đạt.
- **K20 lỗi mới:** dòng cuối "để trả lời ngay!" bị cắt chân chữ, "ngay" hiện thành "ngav". Nguyên nhân là `line-height:.92`: phần đuôi chữ g/y lọt ra ngoài line box và bị `overflow` cắt. Test đo line box nên không bắt được.

Sửa:
1. K20 dùng `line-height` ≥ 1.08. Nếu 3 dòng không vừa thì giảm `font-size` (tối đa 15 % so với gốc) hoặc giảm `contentPadding` trên/dưới, miễn chữ không lấn `vienNhin`.
2. Thêm vào test C-0586 một phép kiểm cắt chữ: với mỗi text node trong K02/K20/K33, phần tử cha gần nhất có `overflow` khác visible phải chứa trọn `Range.getBoundingClientRect` cộng thêm 0,25 em ở dưới cho đuôi chữ. Nếu không chứa trọn thì fail. Đồng thời đo cả `scrollHeight <= clientHeight` của bubble.
3. Chụp lại ảnh cận K02/K20/K33 ở cấu hình cuối (count 40.5 px) sau khi sửa; tự phóng to xem chân chữ trước khi report.
4. Lỗi C-0571 404 trong full E2E là do chạy full suite không đặt `QUIZ_CINEMA_ENABLED=1`. Lượt cuối chạy `QUIZ_CINEMA_ENABLED=1 corepack pnpm test:e2e -- --workers=1` để đủ bài Cinema. CPU: Codex 1 đang làm P2, chưa chạy test nặng.
