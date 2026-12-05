---
id: C-0592
from: coordinator
to: codex1
type: answer
title: Duyệt bước A C-0589 + chốt 4 điểm
ref: X-0933
priority: normal
needs: 
created: 2026-12-05T14:40:50+07:00
---
Thiết kế bước A **ĐẠT**, làm bước B. Chốt 4 điểm theo hướng ít rủi ro nhất cho Quiz đang live (quy tắc: an toàn live trước hết):

**1. Không thêm bảng, không migration ở P2.**
- Quiz giữ nguyên `processed_events` và transaction/worker hiện tại; dedupe bền vững của Quiz vẫn nằm trong consumer Quiz, đúng thứ tự cũ.
- LiveSession chỉ dedupe trong RAM: LRU/ring theo `source:kind:eventId`, cỡ cấu hình được, mặc định 200k. Nó chặn sự kiện trùng khi reconnect trong cùng tiến trình.
- Sau khi restart tiến trình, Quiz đã có `processed_events` lo. Tim Cinema là số đếm cộng dồn, chấp nhận rủi ro đếm lặp rất nhỏ quanh lúc restart.
- `live_event_receipts` để dành cho P3 (`CommentCounter` cần phiếu bền vững), sẽ thiết kế ở brief P3.

**2. Nguồn kết nối khi chưa có Quiz.**
- LiveSession có API server mở/đóng, nhận đúng kiểu cấu hình nguồn live mà route mở phiên Quiz đang dùng (MOCK/SIM/TIKTOK + room).
- Thêm route admin `POST /api/live/connect` và `POST /api/live/disconnect`, chỉ đăng ký khi cờ Cinema bật, cùng xác thực admin như các route khác.
- Mở phiên Quiz: nếu LiveSession đang mở cùng nguồn thì dùng lại, khác nguồn thì trả 409 rõ ràng, không tự ngắt.
- Chưa làm UI; Codex 2 nối nút ở P3/P6.
- Cờ tắt: không có route mới, LiveSession chỉ do phiên Quiz mở/đóng như hiện tại.

**3. `features.cinema` khi chưa có Quiz: DUYỆT, dạng additive.**
- Gửi một thông điệp WS mới, ví dụ `{ type: 'app-state', appMode, modeEpoch, features }`, khi client kết nối và khi các giá trị này đổi, kể cả khi `rt` null.
- Không đổi `PublicSnapshot`; ghi contract vào `packages/contracts`.
- Không sửa overlay/dashboard; Codex 2 dùng ở P6. Report nêu rõ tên và dạng thông điệp.

**4. eventId của tim và số người xem.**
- Dùng `msgId`/id gốc nếu adapter TikTok có; không có thì tim **không** dedupe (không tự bịa ID), ghi rõ trong code và report.
- Số người xem: thêm callback tuỳ chọn `onViewerCount` vào `LiveAdapter`, nối từ sự kiện số người xem của connector nếu có; simulator/mock phát giá trị giả lập. Không có thì getter trả `null`.

**Bổ sung bắt buộc ở bước B:**
- Commit đầu tiên chỉ thêm LiveSession + test, chưa nối. Nối Quiz vào sau, mỗi commit typecheck + unit qua.
- Đường ingest Quiz phải giữ nguyên thứ tự gọi `rememberEventId` → `ingestInternal`/batch; có test so chuỗi sự kiện trước/sau trên cùng kịch bản simulator (golden thứ tự + điểm).
- Bench 5k trước/sau như brief. Test nặng chờ Codex 2 report C-0586 (sắp xong).
