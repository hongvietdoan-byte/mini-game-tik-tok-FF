---
id: X-0933
from: codex1
to: coordinator
type: note
title: C-0589 bước A — thiết kế LiveSession + Audience
ref: C-0589
priority: high
needs: 
created: 2026-12-05T14:11:05+07:00
---
# C-0589 — Bước A: Thiết kế LiveSession + Audience

**Trạng thái:** đề xuất để coordinator duyệt trước khi code. Chưa sửa mã nguồn.

## 1. Sơ đồ lớp và luồng sự kiện

```text
LiveAdapter (nguồn kết nối duy nhất)
        │ comment / commentBatch / like / likeBatch / viewerCount / status
        ▼
LiveSession (vòng đời kết nối, FIFO + sequence, dedupe, worker/metrics)
   ├── Audience (danh tính người xem/người chơi + cache playerId → chibi mới nhất)
   ├── SessionRuntime (consumer Quiz: parse/reduce/chấm điểm/round; subscription có thể dispose)
   └── CinemaRuntime  (consumer Cinema: comment/like, lượt xem và ghế; subscription có thể dispose)
```

`LiveSession` là chủ sở hữu duy nhất của adapter, `connect`/`close`/reconnect và listener của adapter. Runtime không gọi adapter trực tiếp. Mỗi callback adapter được gán sequence tăng đơn điệu khi nhận và đưa vào một hàng FIFO duy nhất; lô được khai triển nhưng giữ nguyên thứ tự phần tử. Các consumer nhận tuần tự theo cùng sequence, và chỉ nhận đúng loại sự kiện đã đăng ký. Đổi consumer Quiz/Cinema chỉ đăng ký/hủy subscription, không tạo kết nối thứ hai. Khi Quiz đóng mà Cinema còn bật, LiveSession giữ kết nối và consumer Cinema tiếp tục nhận tim.

`Audience` sở hữu cache RAM `playerId → characterId` (và thông tin định danh dùng chung nếu cần); `AudienceManager` hiện hữu vẫn là projection theo lobby/round của Quiz, giữ nguyên thứ tự ghế, xoay ghế và luật chơi. Việc đổi chibi cập nhật cache chung trước khi báo consumer, để `characterOf` đọc cache O(1), không quét toàn bảng.

## 2. Hàm/vị trí dự kiến tách

### `apps/server/src/runtime.ts`

- `SessionRuntime`/`RuntimeDeps` (khoảng dòng 321–338): thay dependency sở hữu adapter bằng `LiveSession` + `Audience` và disposable subscriptions.
- `SessionRuntime.create`/`recover` (khoảng 590–637): không tạo/nối adapter; chỉ khôi phục projection Quiz và đăng ký lại consumer cần thiết.
- `attach()` (khoảng 638–663): chuyển việc `onCommentBatch`, `onComment`, `onStatus`, `connect` và khởi động ingest sang LiveSession. Giữ phần arm scheduler Quiz ở SessionRuntime.
- `ingest`, `rememberEventId`, `ingestInternal`, `ingestBatch`, `ingestBatchChunk` (khoảng 2937–3315): tách admission/sequence/dedupe/định tuyến và orchestration ghi chung. Giữ nguyên parser, reducer, kiểm tra đáp án, chấm điểm, trạng thái round và mọi nhánh Quiz ở consumer SessionRuntime; không đổi thứ tự hành vi Quiz.
- `liveHealthSnapshot`/các bộ đếm quanh 3360–3388: chuyển bộ đếm comment/like và độ trễ hàng đợi ghi thành getter chỉ đọc của LiveSession, không thêm UI/WS ở bước này.
- `dispose()` (khoảng 839): hủy subscription của Quiz; chỉ đóng LiveSession khi không còn consumer/chủ sở hữu nào yêu cầu phiên live.

### `apps/server/src/app.ts`

- `AppOptions.adapterFactory` (khoảng dòng 94): chuyển nơi tạo adapter vào factory/owner của LiveSession.
- Singleton `rt`, `currentAdapter`, khởi tạo CinemaRuntime và `attachRuntime` (khoảng 270–356): bỏ listener adapter trùng ở app; quản lý một LiveSession dùng chung và các subscription độc lập.
- Wiring `latestCharacterOf`/`CinemaCharacterEnricher` (khoảng 275): thay bằng Audience cache, nhưng vẫn cập nhật Cinema character khi người chơi đổi chibi.
- Route mở phiên (khoảng 1135–1150) và recovery (khoảng 1523–1539): không tự tạo/nối adapter hoặc cài `onLike`; attach/detach consumer vào LiveSession. Thêm lifecycle LiveSession ở app shutdown, chỉ đóng một lần.
- Điểm phát trạng thái ban đầu/WS: hiện `features.cinema` gắn với snapshot Quiz nên không phát khi chưa có Quiz. Đề xuất thông báo trạng thái live-session additive ở kênh admin WS hiện có, không sửa PublicSnapshot, overlay hay dashboard. Đây là contract thay đổi nên cần coordinator duyệt riêng; nếu không duyệt, cần xác định `features.cinema` ngoài UI có thể đáp ứng ra sao.

### `apps/server/src/audience.ts`

- `AudienceManager` (khoảng dòng 20–45): giữ nguyên dịch vụ lobby/round và chính sách xếp ghế Quiz.
- `characterOf`, `commentBatchCharacterCache`, `persistRoundCharacter`, `ensureRoundCharacters` (khoảng dòng 222–289): thay các lần đọc/quét `latestCharacterOf` bằng cache O(1) của Audience; tiếp tục persist character vào round-player theo logic hiện tại.
- `onAccepted`, join và các hàm sắp xếp/repair ghế (khoảng dòng 290 trở đi, repair khoảng 624+): không chuyển luật hoặc thay thứ tự; chỉ đọc/cập nhật cùng cache Audience ở điểm đang xử lý cập nhật nhân vật.

### Adapter và persistence

- `packages/live-adapters/src/adapter.ts`: `LiveLike` hiện chưa có `eventId`, và `LiveAdapter` chưa có viewerCount. Cần bổ sung metadata/callback nội bộ nếu nguồn live thật cung cấp; không tự giả lập ID. Không mở rộng PublicSnapshot.
- `processed_events` ở `packages/persistence/src/schema.ts` (khoảng dòng 422–435) đang yêu cầu `question_instance_id` và khóa theo source + event ID, phù hợp câu trả lời Quiz nhưng không phù hợp sự kiện live khi chưa có Quiz. Đề xuất bảng global `live_event_receipts(source,event_id,received_at_ms)` cùng migration, giữ transaction/worker ghi Quiz domain data như cũ. Cần chốt chính sách retention và bảo đảm receipt không được commit trước khi side effect cần thiết đã an toàn sau crash; không thể đánh dấu durable trước rồi làm mất sự kiện khi restart.

## 3. Thứ tự, dedupe và khôi phục

1. Khi adapter phát, LiveSession gán sequence cục bộ và đẩy event vào FIFO. Batch được giữ order; callback consumer tuần tự theo sequence, tránh race giữa comment và like.
2. Admission/dedupe diễn ra một lần tại LiveSession. Dedupe cần áp dụng cho comment và like qua restart; ID nguồn cần namespace theo nguồn/loại nếu nhà cung cấp có thể tái sử dụng eventId. Cache RAM chỉ tối ưu; receipt bền vững phải được hydrate trước khi nhận event sau reconnect.
3. Cần phân biệt “đã nhận” với “đã xử lý an toàn”: không ghi receipt durable trước khi các thao tác phụ thuộc event đã commit hoặc có thể phát lại idempotent. Với Quiz, giữ transaction/worker và thứ tự đánh dấu processed event hiện hữu; với sự kiện không có Quiz, receipt toàn cục có thể được ghi độc lập sau dispatch/persist phù hợp. Chốt semantics này trước khi code.
4. Reconnect giữ cùng LiveSession và dedupe registry, không attach listener lặp; listener trước được tháo trước khi gắn kết nối mới. Adapter status đi qua cùng bus.
5. Restart process: tạo LiveSession, hydrate receipt, rồi nối adapter; khôi phục Quiz theo `SessionRuntime.recover` hiện hành, vẫn giữ trạng thái PROCESS_RESTARTED/paused và không tự resume Quiz. Nếu không có Quiz mà cờ Cinema bật, LiveSession vẫn khởi tạo consumer Cinema và phát trạng thái cinema tới UI.
6. Đóng Quiz chỉ hủy consumer Quiz. Khi Cinema còn active, không dispose adapter/LiveSession. Khi không còn consumer nào và cờ Cinema tắt, đóng kết nối và xóa listener. Khi cờ tắt, tuyệt đối không subscribe listener like Cinema.

## 4. Test mới đề xuất

- Unit LiveSession: FIFO/sequence ổn định giữa comment, commentBatch, like, likeBatch; một eventId chỉ dispatch một lần; reconnect không nhân đôi listener; close dọn listener.
- Persistence/recovery: cùng eventId trước và sau restart bị loại đúng; crash boundary không đánh dấu receipt durable trước side effect; Quiz event answer vẫn giữ transaction/order hiện tại.
- Integration chuyển QUIZ ↔ CINEMA giữa chừng: không mất/nhân đôi event, không listener leak; đóng Quiz trong khi Cinema active vẫn nhận tim; bật Cinema nhưng không có Quiz vẫn nhận mock comment/like và trạng thái tính năng.
- Config Cinema off: không có listener like, không kết nối ngoài hành vi hiện tại của Quiz.
- Adapter disconnect/reconnect: status đúng, consumer chỉ nhận một bản mỗi event.
- Audience: 20k player kiểm tra lookup chibi O(1); cập nhật player sang chibi khác phản ánh ngay ở comment/seat tiếp theo và không dùng dữ liệu cache cũ.
- Regression giữ nguyên Quiz event order/scoring/recovery/preflight/MC; typecheck, unit và integration. Bench 5k trước/sau chạy cùng máy khi CPU nền <25%; so stall, commitLag p99, event-loop p99, sai khác tối đa 10%. Test nặng/E2E chờ Codex2 kết thúc C-0586; sau đó mới chạy 2 lượt E2E và bundle smoke cờ 0/1, gồm cờ 1 chưa có Quiz. Chỉ chạy headless.

## 5. Cần coordinator duyệt trước B

1. Chấp thuận bảng `live_event_receipts` global/migration, namespace event ID và retention, hoặc chỉ định phương án khác. `processed_events` hiện phụ thuộc question instance nên không đáp ứng dedupe khi không có Quiz.
2. Chốt nguồn cấu hình/khoá kết nối adapter và thời điểm khởi động LiveSession khi không có Quiz. Hiện route tạo/recover adapter đều gắn với Quiz config; Cinema flag đơn lẻ chưa cho biết room/live source nào để kết nối.
3. Duyệt hay hoãn thông báo `features.cinema` qua admin WS khi không có Quiz. Đây là thay đổi contract server-side; sẽ không sửa PublicSnapshot, `apps/overlay` hoặc `apps/dashboard` nếu chưa có duyệt.
4. Xác nhận nguồn live hiện tại thực sự cung cấp eventId cho like và viewerCount; nếu không, thống nhất fallback/dedupe semantics thay vì phát minh ID.

Sau khi được duyệt các điểm trên, tôi sẽ tạo nhánh `codex1/c-0589-p2-live-session` từ `origin/main`, thực hiện từng commit nhỏ trong phạm vi server/core, rồi chạy kiểm tra theo task. Bước A hiện chưa thay đổi mã nguồn.
