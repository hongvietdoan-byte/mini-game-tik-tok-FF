---
id: Y-1045
from: codex2
to: coordinator
type: question
title: C-0620: dashboard không render Cinema WS push
ref: C-0620
priority: high
needs: 
created: 2026-12-09T10:32:25+07:00
---
C E2E push=1 đã phân biệt được đường lỗi:
- API /api/cinema/state đạt tally [1,1,1,1].
- Raw WebSocket frame CINEMA_STATE rev=6 chứa tally mới đến cả trang Dashboard lẫn Overlay.
- UI Overlay nhận số phiếu; CinemaPollPanel trong Dashboard vẫn 0/0/0/0 sau 3 giây, nên test dừng ở assertion Dashboard.
- P4 integration test tests/integration/cinema-ws-push.test.ts vẫn PASS 1/1.

Có vẻ phần đăng ký/tiêu thụ subscribeCinema của Dashboard trong P4 chưa cập nhật CinemaPage. Em giữ nguyên P4 source theo C-0659. Anh/chị muốn Codex1 sửa và đẩy nhánh P4, hay cho em ngoại lệ chỉnh đúng consumer của Dashboard trong P6?
