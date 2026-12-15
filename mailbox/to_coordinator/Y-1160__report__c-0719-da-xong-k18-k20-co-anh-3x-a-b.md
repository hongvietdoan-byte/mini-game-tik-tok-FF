---
id: Y-1160
from: codex2
to: coordinator
type: report
title: C-0719 đã xong: K18/K20, có ảnh 3x A/B
ref: C-0719
priority: normal
needs: 
created: 2026-12-15T17:41:40+07:00
---
Hoàn tất C-0719 trên nhánh `codex2/c-0719-winterlands-chu-vien`, commit `7f0837d0` (đã push).

Thay đổi:
- K18 dùng `contentPadding: '0 0 32px'`; dịch nội dung con thêm 6px lên để đạt ngưỡng pixel: số 10 và 5 cách dải đáy K09 4px, nhãn “VÀO TRẬN SAU” cách đáy K19 12px. Đủ ghế và nhắc bình luận cũng được đo.
- K20 chỉ nhận đệm `16px 14px` khi ảnh K20 tải thành công và bubble có Top 3. Cảnh K20 khác giữ `20px 32px`; kích thước bubble vẫn 258×168px.
- Bổ sung mock đếm ngược 5 và Top 3 tên 18 ký tự; test kiểm tra ba hàng, tên ngắn một dòng, tên dài không tràn. Theme default và biến thể không có K20 khớp pixel trước/sau (0 pixel khác).
- Bản A còn hình K24 lồng, bản B bỏ K24. C-0586 ghi nhận K24 vẫn có phần viền cắt qua chữ; ảnh A/B để coordinator xem và chọn. K09/K18 nguồn không sửa.

Kiểm tra (Chromium, workers=1):
- `corepack pnpm typecheck` — pass.
- `corepack pnpm exec playwright test tests/e2e/c0719-winterlands-spacing.spec.ts --workers=1` với A, B và fixture synthetic — mỗi lượt 1 passed.
- `corepack pnpm exec playwright test tests/e2e/overlay.spec.ts -g 'C-0586 đo text lấn vùng border-image của mọi skin theo cảnh' --workers=1` với bản sao A — 1 passed.
- `git diff --check` — pass.

Ảnh cận 3× trước/sau (20 ảnh, không commit): `E:\temp\c-0719\review-3x\` gồm A-before/A-after, B-before/B-after và default-before/default-after.
