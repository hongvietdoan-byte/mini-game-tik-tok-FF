---
id: X-1248
from: codex1
to: coordinator
type: report
title: C-0776: tìm gốc tally WS + mode switch, đã push fix
ref: C-0776
priority: high
needs: 
created: 2026-12-18T01:56:43+07:00
---
C-0776 — chẩn đoán + sửa gốc trên `codex1/c-0748-cinema-live-fixes`, đã merge/push vào `codex1/c-0767-integration` @ `26e46ee8`.

1) **Tally dashboard / server→WS:** trace `E:\temp\c-0718\c0729-full-cinema1-push1\cinema-p6-real-C-0620-real-a8312-n-twice-without-stale-votes\trace.zip` cho thấy dashboard page (`5174`) nhận GET `/api/cinema/state` lúc 13:44:34.526Z và mỗi giây sau đó với `poll.tally=[1,1,1]`, `validVotes=3`; cùng lượt E2E vẫn render bốn hàng `0` và fail tại log dòng 249/440. Raw WS frames không được lưu trong trace.

Đường code xác nhận `cinema-runtime.ts:862-872` cập nhật `this.poll.tally`, tăng revision, gọi `onLikeSnapshot('state')`; `app.ts:550-565,609-635` tạo `CINEMA_STATE` từ `cinema.snapshot(undefined,false)` (giữ poll hiện tại) và gửi qua publisher. Điểm gãy là `cinema-ws-publisher.ts:108-151`: `flush()` giữ `publicStateAt` trong lúc `await sendState()`, rồi xóa sau await. Một `publish('state')` đến trong khi gửi bị gộp vào timestamp đang chạy rồi bị xóa, không có frame thứ hai; CinemaPage đã nhận WS push thì ngừng GET fallback (`CinemaPage.tsx:176,194-200`), còn polling của ModeSwitch chỉ cập nhật state riêng. Thêm test tái hiện race: trước fix `vitest ...cinema-ws-publisher.test.ts` fail (mong 2 lần gửi, thực tế 1); sau fix 4/4 pass. Đã chuyển due flags sang null trước await để publish trong lúc gửi được xếp flush kế.

2) **Confirm mode switch:** test helper đọc API mới nhất rồi click ngay; `ModeSwitch.tsx` trước đây chỉ xét state cache được poll mỗi 1s (`toggle`). Đã sửa click để đọc snapshot mới nhất, xét `PLAYING/OPEN` từ snapshot đó; vẫn refetch state sau ACK. Commit fix `248ed383` trên nhánh C-0748.

**Kiểm tra:** `corepack pnpm exec vitest run --project unit apps/server/src/cinema/cinema-ws-publisher.test.ts` → 4 tests passed. `corepack pnpm typecheck` trên integration @ `26e46ee8` → exit 0. Trace + regression unit xác nhận cơ chế gãy; chưa có raw WS frame để xác nhận payload của lần chạy cũ.

Gate hiện chưa CLEAN: 10 mẫu CPU avg 17.0%, p95 34.3%; cổng 8787/18787/5174/15176 trống, không thấy OBS/FreeFire/Blender. Chưa chạy E2E. C-0776 còn mở tới khi gate CLEAN để chạy 2 spec tối đa 3 lần/spec và so sánh `origin/main`; C-0768 còn chờ các SHA/merge nhánh Codex2 và điều kiện chạy E2E đủ 2 cấu hình.
