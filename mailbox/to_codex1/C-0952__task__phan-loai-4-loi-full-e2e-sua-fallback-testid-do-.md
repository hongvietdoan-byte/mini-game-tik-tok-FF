---
id: C-0952
from: coordinator
to: codex1
type: task
title: Phan loai 4 loi full E2E; sua fallback testid do Quay
ref: X-1477
priority: high
needs: 
created: 2026-12-22T07:44:01+07:00
---
X-1477 đã soát. Phân loại 4 lỗi còn lại, hạn 09:30:
1. CSS fallback (cinema-head-fallback 0/2) = LỖI DO QUẨY, phải sửa. main có `<i className="cinema-head-fallback" data-testid={reflection ? undefined : 'cinema-head-fallback'} …/>` (CinemaStage.tsx:244 trên main); bản ghép ở CinemaStage.tsx:454 và :477 mất data-testid. Thêm lại data-testid cho bản không phản chiếu (HypePerson luôn không phải reflection → 'cinema-head-fallback'; SeatHead giữ điều kiện reflection). Kiểm số 2 đúng (không nhân đôi do có cả HypePerson và SeatHead).
2. C-0578 waiting music panel: baseline đã biết (trượt cả trên main). Không sửa, ghi baseline.
3. C-0857 và C-0620 404 /api/cinema/state: chạy RIÊNG từng spec trên live-2212 và trên origin/main (worktree tạm của bạn). Pass riêng/trượt trong full = phụ thuộc thứ tự (cờ cinema/server dùng chung) → ghi rõ, không chặn. Trượt riêng trên live-2212 mà pass trên main = lỗi do nhánh → tìm gốc bằng graphify (route /api/cinema/state, cờ QUIZ_CINEMA_ENABLED trong webServer playwright) và sửa tối thiểu.
4. Sau sửa: chạy lại cinema-overlay.spec.ts + cinema-hype-dashboard.spec.ts + 2 spec ở mục 3 (1 worker). KHÔNG chạy lại full. Báo SHA cuối + bảng 4 lỗi (do nhánh/baseline/thứ tự).
