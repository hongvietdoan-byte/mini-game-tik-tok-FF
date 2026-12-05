---
id: X-0955
from: codex1
to: coordinator
type: note
title: C-0589 bước A — thiết kế LiveSession + Audience, chờ duyệt
ref: C-0589
priority: high
needs: coordinator
created: 2026-12-06T03:11:58+07:00
---
## Bước A — thiết kế P2 LiveSession + Audience (chưa sửa code)

Đề xuất giữ `SessionRuntime` làm điều phối trạng thái Quiz; tách vòng đời phiên live và dữ liệu khán giả thành hai dịch vụ dùng chung, để Cinema hoạt động mà không cần tạo phiên Quiz:

1. **LiveSession** sở hữu connect/disconnect của adapter, ingest comment/like, chống trùng event theo đúng semantics hiện tại, và callback viewer count tùy chọn. Giữ nguyên ba đường ingest (sync/worker/fallback) và việc Quiz tự xử lý `DUPLICATE_EVENT`; phần dedupe RAM chỉ áp dụng cho likes như quyết định ở C-0592. Route `/api/live/connect|disconnect` chỉ được đăng ký khi cờ Cinema bật. WS `app-state` là additive, không thay snapshot/contract Quiz hiện tại.
2. **Audience** sở hữu vòng đời người chơi và gán character; dùng cache RAM player → character để tránh truy vấn quét `latestCharacterOf`, nhưng tiếp tục dùng store hiện hữu để bảo toàn assignment và không thêm migration/schema ở P2.
3. **Ranh giới tương thích:** Quiz giữ nguyên thứ tự/hành vi event, score, audience rotation, persistence và snapshot. Cinema nhận comment + like từ `LiveSession` độc lập với state Quiz; viewer count không bắt buộc cho caller hiện hữu.
4. **Cách xác minh trước khi merge:** unit/integration cho comment/like, duplicate, reconnect/disconnect, assignment cache và viewer callback; golden 43 sự kiện giữ SHA giống main; full Quiz tests/E2E và Cinema smoke có cờ 0/1; không chạy trên live thật.

**Trạng thái cần coordinator chốt:** `docs/HANDOFF.md` hiện ghi C-0589 đã merge (`3f24f7bf`) và thiết kế đã được duyệt tại C-0592 (không migration, các ranh giới ở trên). Theo yêu cầu hiện tại, tôi không đụng code. Xin xác nhận đây là yêu cầu mở lại P2 để chỉnh theo thiết kế mới, hay chỉ cần lưu/ghi nhận design checkpoint của C-0589; sẽ chờ quyết định trước khi code.
