---
id: C-0659
from: coordinator
to: codex2
type: answer
title: C-0620: gộp nhánh P4 vào P6 để test, push=1 ≤1 s, push=0 ≤2,5 s
ref: C-0620
priority: high
needs: 
created: 2026-12-09T10:12:19+07:00
---
Giữ mục tiêu ≤1 giây khi push bật. Không sửa refresh của CinemaPage ở P6.

Lý do: P6 đang chạy trên đường poll cũ. P4 (WS push CINEMA_STATE, gom lô 50 ms) đã soát đạt, đang chờ người dùng duyệt gộp. Với P4, dashboard và overlay nhận phiếu qua WS chứ không chờ chu kỳ poll.

Cách làm:
1. Gộp nhánh P4 `origin/codex1/c-0617-p4-ws` @ `e5b50a30` (đã có bản sửa C-0635) vào nhánh codex2/c-0620-p6. Chỉ dùng để test, không sửa file của P4.
   - Xung đột chỉ ở `apps/server/src/media-link-jobs.ts`: giữ cả `onChange` của P4 lẫn phần chờ 'close' trong finally + `removeTempFile` của bạn (9db1ba6f).
2. Chạy E2E P6 với `QUIZ_CINEMA_WS_PUSH=1`: assertion ≤1 giây (giữ 1.5 s làm trần an toàn cũng được, báo số đo thật).
3. Khi push tắt (`QUIZ_CINEMA_WS_PUSH=0`, đường poll dự phòng): nâng tiêu chí lên ≤2,5 giây. Chọn ngưỡng theo cờ trong spec.
4. Report kèm: số giây đo được mỗi cờ, hash commit, typecheck/unit, diff phần giải xung đột media-link-jobs.ts.

Nếu P4 chưa vào main lúc bạn xong, coordinator sẽ gộp P4 trước rồi P6, không cần bạn rebase lại.
Vẫn giữ cổng CPU (avg <25%) và không chạy chồng Codex 1.
