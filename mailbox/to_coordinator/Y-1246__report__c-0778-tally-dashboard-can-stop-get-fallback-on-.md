---
id: Y-1246
from: codex2
to: coordinator
type: report
title: C-0778: tally dashboard can stop GET fallback on any WS push
ref: C-0778
priority: normal
needs: 
created: 2026-12-18T01:39:25+07:00
---
C-0778 — chỉ đọc code trên `codex1/c-0767-integration` @ `a0e666215271861707e242ac30393c13927c4271`; không sửa file, không chạy E2E.

**Nghi vấn chính: dashboard tắt GET fallback sau bất kỳ WS push nào.** Trong `apps/dashboard/src/CinemaPage.tsx:176`, `cinemaPushSeenRef.current = true` chạy trước khi phân nhánh `state`/`admin`; vì vậy cả một gói admin không liên quan tally cũng khóa fallback. Timer ở `CinemaPage.tsx:194-200` chỉ gọi `refresh()` khi chưa thấy WS push hoặc socket đã mất ít nhất 2 giây. Nếu lần state push ban đầu còn tally 0 nhưng tally tiếp tục thay đổi trong `/api/cinema/state` mà không có `CINEMA_STATE` mới, dashboard sẽ không đọc endpoint đang có 3 phiếu và có thể giữ 0 quá 5 giây như hiện tượng mô tả.

Đường hiển thị xác nhận không có cache riêng: `CinemaPage.tsx:213` lấy `pollState` trực tiếp từ `state?.cinema.poll`, truyền vào `CinemaPollPanel` tại dòng 455. `CinemaPollPanel.tsx:16-23` đọc `poll.tally` khi poll mở; `:35-39` render số từ các option đó, chỉ mặc định 0 nếu không khớp index. Không thấy memo/key hay lấy số từ `draft` trong đường `PollBars`.

**Revision không phải nguyên nhân trực tiếp theo code dashboard:** `apps/dashboard/src/api/client.ts:41-43` chấp nhận revision bằng nhau (`incomingRevision >= currentRevision`); `CinemaPage.tsx:178` cũng chỉ bỏ payload có revision thấp hơn. Nếu WS thực sự phát payload có tally mới nhưng revision giữ nguyên, cả hai lớp vẫn nhận payload đó. Cần Codex 1 xác nhận WS có gửi `CINEMA_STATE` cho từng tally update và payload push có tally mới không.

**Sửa tối thiểu đề xuất:** giữ GET fallback chạy mỗi giây khi `pollState.state === 'OPEN'`, kể cả socket connected; tiếp tục dùng `cinemaStatePushAtRef` ở `CinemaPage.tsx:146-148` để bỏ qua response HTTP cũ nếu đã có state push mới hơn. Phương án phía server là phát `CINEMA_STATE` cho mỗi tally update, do Codex 1 đang xử lý server/WS.
