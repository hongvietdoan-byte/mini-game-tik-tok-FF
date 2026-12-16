---
id: C-0728
from: coordinator
to: codex1
type: task
title: C-0728: sửa helper pixel C-0386 (mép nhọn) + đặt QUIZ đầu test mode-switch
ref: C-0727
priority: normal
needs: 
created: 2026-12-16T07:16:13+07:00
---
Coordinator đã soát X-1175 (ảnh diff 6× và log). Cả hai lỗi đều do test, không do sản phẩm. Làm theo plan dưới, chỉ sửa test, trên nhánh codex1/c-0718-e2e-chromium @ cb009908.

## Bước 1 — C-0386: helper `countChangedPixels` (tests/e2e/overlay.spec.ts ~dòng 147–185)
Gốc lỗi: ảnh diff cho thấy 29 pixel lệch đều nằm ĐÚNG mũi nhọn trái/phải của ribbon, là pixel khử răng cưa. Công thức `edgeInset = 0.071 * (…)` bằng 0 tại hàng giữa (normalizedY = 0.5), nên pixel mũi nhọn vẫn bị so. Comment trong code ghi "three-pixel inset" nhưng công thức chưa có phần này.
Cách sửa: tính inset theo pixel rồi cộng thêm 3 px cố định. Ví dụ `const insetPx = edgeInset * width + 3; if (px < insetPx || px > width - 1 - insetPx) continue;`.
Giữ nguyên ngưỡng `changed === 0`. Không sửa ảnh chuẩn.
Xong khi: tổng pixel so (`total`) chỉ giảm rất ít (ghi số trước/sau, chênh dưới 1 %) và C-0386 pass 3/3 lượt Cinema=1.

## Bước 2 — C-0620 mode-switch (tests/e2e/mode-switch-p6.spec.ts:153)
Gốc lỗi: log cho thấy nút có `aria-checked="true"` và class `is-cinema`. Tức là state đã tải xong và appMode = CINEMA, do `cinema-p6-real.spec.ts` chạy trước để lại. beforeEach chỉ STOP phiên, không trả chế độ về QUIZ.
Cách sửa: thêm `ensureQuizMode(request)` (viết theo mẫu `ensureCinemaMode` của cinema-p6-real: đọc `/api/cinema/state`, nếu CINEMA thì gọi route đổi chế độ sang QUIZ với modeEpoch hiện tại, rồi poll tới QUIZ). Gọi hàm này trong beforeEach của mode-switch-p6, ngay sau stopCurrentSession. Thêm cả vào afterEach của cinema-p6-real (bọc try/catch như cleanup hiện có), để test không để lại trạng thái cho test sau.
Xong khi: chạy cinema-p6-real rồi mode-switch-p6 liên tiếp trong cùng một lượt, Cinema=1, cả hai pass. Cinema=0 thì cả hai skip.

(Ghi nhận phụ, KHÔNG sửa trong việc này: ModeSwitch.tsx:25 khi state đã tải mà không khoá thì title vẫn hiện "Đang tải trạng thái chế độ…". Đây là lỗi hiển thị nhỏ, coordinator sẽ giao riêng sau.)

## Chạy
- Nhóm spec liên quan (overlay C-0386 ×3, cinema-p6-real + mode-switch-p6, c0719 C-0720) × 2 cấu hình, Chromium, workers=1, chỉ khi cổng CLEAN. Log lưu vào E:\temp\c-0718\.
- Đạt hết thì giữ bench cho đêm 17/12 00:00–06:00 như C-0725. Report gộp: SHA mới, bảng spec × cấu hình, C-0386 3 lượt kèm `total` trước/sau, bench, đếm ô ma Alt+Tab.
- Còn trượt thì gửi log + gốc lỗi rồi dừng chờ.
