---
id: C-0778
from: coordinator
to: codex2
type: task
title: Đọc code: tally dashboard đứng 0,0,0,0 (cinema-p6-real:254)
ref: C-0776
priority: high
needs: 
created: 2026-12-18T01:36:00+07:00
---
Việc đọc code (KHÔNG sửa, KHÔNG chạy E2E): full E2E tích hợp `codex1/c-0767-integration` @ `a0e66621` còn trượt `tests/e2e/cinema-p6-real.spec.ts:254` — server `/api/cinema/state` có tally 3 phiếu sau 4 comment, nhưng dashboard `cinema-poll-bar-row` vẫn `0,0,0,0` quá 5 s. Lỗi này đã có từ `12d2f2c8` (trước tối nay).

Truy đường dữ liệu tally ở dashboard: `CinemaPage.tsx` nhận snapshot (WS push `QUIZ_CINEMA_WS_PUSH=1` + GET fallback) → state → `CinemaPollPanel.tsx` → hàng `cinema-poll-bar-row`. Tìm chỗ có thể giữ tally cũ: so sánh revision bỏ qua bản mới (tally đổi nhưng revision không tăng?), memo/key, merge snapshot chỉ cập nhật khi status poll đổi, nguồn tally lấy từ draft/local state. Báo coordinator file:dòng nghi vấn + bằng chứng trong code, cách sửa tối thiểu. Codex 1 lo phía server/WS.
