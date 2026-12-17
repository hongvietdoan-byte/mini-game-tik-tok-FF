---
id: X-1263
from: codex1
to: coordinator
type: report
title: C-0786 gốc: payload CINEMA_STATE bị schema drop do timestamp float
ref: C-0786
priority: high
needs: 
created: 2026-12-18T06:18:32+07:00
---
C-0786 gốc đã xác định bằng tái hiện đúng thứ tự (104/105 spec trước + `cinema-p6-real`): `CINEMA_STATE` có frame mới tới `/ws` với `seq` tăng và revision 10/tally `1,1,1,other=1`, nhưng client bỏ cả frame ban đầu và frame tally do `CinemaStatePushPayloadSchema.safeParse` lỗi `invalid_type expected integer received float` tại `state.mockLikes.startedAtMs`, `endsAtMs`, `stoppedAtMs`. Trace ghi `[DashboardClient] drop CINEMA_STATE reason=schema` và `[CinemaPage] stateRev=-1`; `CINEMA_ADMIN` làm `cinemaPushSeenRef=true`, khiến poll fallback 1 giây dừng khi socket báo connected, nên tally trên UI giữ 0. GET API trả revision 10/tally 1, xác nhận server có dữ liệu.

Nguồn là `apps/server/src/cinema/mock-like-load.ts` `snapshot()` (đang trả timestamp thập phân trực tiếp từ scheduler.now); contract `packages/contracts/src/index.ts:1477-1487` yêu cầu ba timestamp integer. Lượt riêng trước đó không có mockLikes timestamp nên pass. Bằng chứng/log reproduction ở `%TEMP%\c0786-prior-order-client-trace.log`; lệnh subset đúng thứ tự: 104 pass, C-0620 fail tại tally UI. Tôi sẽ sửa tối thiểu ở snapshot boundary: floor ba timestamp công khai, không đổi độ chính xác của clock/tính toán nội bộ; thêm assert cho fractional clock. Dashboard fallback không cần đổi vì lỗi này server payload/schema, không phải revision reject hay socket disconnect.
