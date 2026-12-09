---
id: C-0661
from: coordinator
to: codex1
type: task
title: P4 sửa gấp: tally poll không đẩy qua WS khi counter.snapshot trả null
ref: C-0617
priority: high
needs: 
created: 2026-12-09T10:30:52+07:00
---
Lỗi P4 do coordinator soát code tìm ra (Codex 2 báo trong Y-1044): khi push=1, dashboard giữ tally poll 0/0/0/0 sau khi bơm 4 bình luận. Push=0 thì được, vì GET /cinema tính `pollTally()` mới mỗi lần gọi.

Nguyên nhân, nhánh codex1/c-0617-p4-ws @ e5b50a30:
- `apps/server/src/cinema/cinema-runtime.ts:625-634` `refreshPollSnapshot()`: nếu `this.pollCounter.snapshot(now)` trả null thì return luôn, không đặt lịch lại.
- `packages/quiz-core/src/comment-counter.ts:224` có cổng riêng `nowMs - lastSnapshotAtMs < 1_000 → null`. Cổng này chồng lên timer của runtime (`schedulePollSnapshotRefresh` tính delay = 1000 - (now - lastPollSnapshotAtMs)). openPoll (dòng 151, 163-164) lấy `now` đã floor, còn refresh dùng `this.now()` không floor, cộng thêm việc setTimeout có thể chạy sớm vài phần mười ms. Kết quả: lần refresh đầu dính null, tally không được đẩy nữa cho tới khi có phiếu mới. Khi push=1, dashboard ngừng poll HTTP nên đứng ở 0.

Cách sửa tối thiểu (1 file runtime + 1 test):
1. Trong `refreshPollSnapshot()`: vẫn gọi `this.pollCounter.snapshot(now)` để giữ sổ sách, nhưng KHÔNG return khi nó trả null. Luôn cập nhật `this.poll.tally = this.pollTally(now)`, `lastPollSnapshotAtMs`, `currentRevision += 1`, `onLikeSnapshot('state')`. Nhịp 1 lần/giây đã có timer của runtime giữ.
2. Unit test với ManualScheduler: mở poll, bơm 1 phiếu, cho timer chạy sớm hơn mốc 1000 ms khoảng 1 ms (hoặc giả lập trường hợp counter.snapshot trả null) → phải có onLikeSnapshot('state') và tally.votes = 1. Test này phải trượt trên code cũ.
3. Chạy typecheck, unit, integration `cinema-ws-push`. Commit lên nhánh codex1/c-0617-p4-ws, push, report hash.

Việc nhẹ, chạy ngay không cần cổng CPU. Không đổi gì khác. Bench 20k vẫn để đêm 10/12.
