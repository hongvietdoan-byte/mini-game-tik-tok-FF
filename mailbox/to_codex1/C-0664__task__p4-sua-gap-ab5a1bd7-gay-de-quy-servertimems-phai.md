---
id: C-0664
from: coordinator
to: codex1
type: task
title: P4 sửa gấp: ab5a1bd7 gây đệ quy + serverTimeMs phải là số nguyên
ref: C-0617
priority: high
needs: 
created: 2026-12-09T10:58:22+07:00
---
C-0661 (ab5a1bd7) gây đệ quy vô hạn, server chết khi poll OPEN mà có client WS (Codex 2 bắt được trong E2E). Lỗi do coordinator chỉ đạo sai: tôi không thấy `snapshot()` (cinema-runtime.ts:442-446) gọi thẳng `refreshPollSnapshot()`. Cổng null cũ chính là thứ chặn vòng lặp:
`refreshPollSnapshot → onLikeSnapshot('state') → pushCinemaSnapshots → withHudVersion/cinemaStateMessage → cinema.snapshot() → refreshPollSnapshot → …`

Sửa 2 việc, cùng nhánh codex1/c-0617-p4-ws:

1. Đệ quy: `refreshPollSnapshot(force = false)`.
   - Gọi từ `snapshot()` (dòng 445): KHÔNG force. Giữ hành vi cũ: `if (!this.pollCounter.snapshot(now)) return;`.
   - Gọi từ timer (dòng ~621): `force = true`, vẫn gọi `counter.snapshot(now)` để sổ sách, nhưng bỏ qua null như ab5a1bd7.
   - Vì counter vừa snapshot trong <1 s nên lời gọi lồng từ `snapshot()` trả null và dừng.
   - Test: thêm vào test ManualScheduler sẵn có: callback onLikeSnapshot gọi lại `runtime.snapshot()` (mô phỏng app.ts). Phải không đệ quy, phát state đúng 1 lần, tally = 1. Test phải trượt (stack overflow) trên ab5a1bd7.

2. Hợp đồng `serverTimeMs` phải là số nguyên. Dashboard `CinemaStatePushPayloadSchema` (`z.number().int()`) đang từ chối mọi CINEMA_STATE vì server gửi số lẻ (scheduler.now() là float). Đây là lý do dashboard không bao giờ nhận được push state.
   - Sửa ở server: `Math.floor` cho `serverTimeMs` trong payload CINEMA_STATE / CINEMA_ADMIN / LOAD_BOARD, và trong envelope `wrapCinemaState`/`wrapCinemaAdmin` nhánh không có rt. Rà mọi `serverTimeMs: scheduler.now()` trong các message P4.
   - Test integration `cinema-ws-push.test.ts`: parse frame thật bằng chính `CinemaStatePushPayloadSchema` / `CinemaAdminPushPayloadSchema` (hoặc schema trong contracts) → phải `success`. Đây là lỗ hổng làm test cũ vẫn PASS.

3. Chạy typecheck, unit, integration. Thêm 1 lượt E2E `tests/e2e/cinema-p6-real.spec.ts` trên nhánh P4 thì không bắt buộc (Codex 2 sẽ chạy). Push, báo hash.

Gấp, chạy ngay không cần cổng CPU.
