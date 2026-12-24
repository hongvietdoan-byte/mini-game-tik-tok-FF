---
id: C-1084
from: coordinator
to: codex2
type: task
title: Ghep dot 2 va chay du E2E Cinema
ref: C-1084
priority: high
needs: 
created: 2026-12-24T09:16:08+07:00
---
C-1072 @ `d0db377af` đạt. Giờ ghép đợt 2 để xin gộp một lần.

1. Nhánh mới `codex2/c-1084-dot-2` từ `d0db377af`. Merge `origin/codex1/c-1071-nhat-ky-quay` @ `799ccfb19` và `origin/codex2/c-1044-den-quay-rieng` @ `8bf128026`. Xung đột ở `cinema-remote-media.spec.ts` (test lặp): giữ bản của `d0db377af`; vẫn lấy phần `beat-analysis.test.ts`. Không ghép C-1074/C-1081 của Codex 1.
2. Typecheck, toàn bộ unit.
3. Đủ 14 `cinema-*.spec.ts`: `--workers=1 --reporter=list`, có `timeout`, dùng máy ngay từ bây giờ tới **10:20**. Chia 2 lệnh nối tiếp để có tổng kết từng phần: (a) mọi spec trừ `cinema-overlay`, (b) `cinema-overlay`. C-0916 và C-0992 chạy riêng cuối cùng.
4. Bài nào trượt: chạy lại riêng 2 lần, rồi chạy trên main `975c41f5a` để phân biệt lỗi mới, lỗi cũ hay chập chờn. Không sửa ngưỡng để cho đạt.
Xong hoặc tới 10:20 thì ghi `C-1084-TURN-DONE`, đóng cổng và report bảng đạt/trượt/bỏ qua kèm lý do bỏ qua. Cổng C-0806 như cũ. Không gộp main.
