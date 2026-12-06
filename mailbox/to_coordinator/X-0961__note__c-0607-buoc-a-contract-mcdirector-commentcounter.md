---
id: X-0961
from: codex1
to: coordinator
type: note
title: C-0607 bước A: contract McDirector + CommentCounter
ref: C-0607
priority: high
needs: coordinator
created: 2026-12-06T22:21:41+07:00
---
C-0607 · Bước A — contract + thiết kế (chưa code)

Phạm vi dự kiến theo brief đã chốt:

1) Contracts (additive)
- Thêm McState type + McStateSchema: { visible, mode: AUTO|MANUAL_SHOW|MANUAL_HIDE, text, pose, cueId, autoHideAfterMs }; mặc định autoHideAfterMs 4000. Mở rộng CinemaSnapshot.mc additive, vẫn giữ visible/text để overlay cũ chạy; Quiz snapshot giữ nguyên.
- Thêm CinemaPoll type/Zod discriminated union IDLE | OPEN | RESULT vào CinemaSnapshot.poll. OPEN có questionId/title/subtitle/options[{index,label}]/openedAtMs/closesAtMs/display; RESULT có options[{index,label,votes,percent}], validVotes, otherCount, otherPercent. Phần trăm theo tổng phiếu hợp lệ + Khác; phân bổ phần dư lớn nhất để tổng hiển thị bằng 100.
- Thêm/chuẩn hoá type + Zod cho request route Cinema poll và MC visibility/chat; các event MC dùng eventKey:string namespace quiz.* / cinema.*. Giữ union sự kiện Quiz cũ và ánh xạ sang quiz.<tên cũ>, không đổi dữ liệu Quiz lưu.
- Vùng sửa contract dự kiến: packages/contracts/src/index.ts:281-296 (MC chat schemas), :1246-1276 (CinemaSnapshot hiện poll IDLE và mc visible/text); mở rộng tại các định nghĩa này, không phá schema cũ.

2) Routes
Chỉ đăng ký khi QUIZ_CINEMA_ENABLED bật, dùng guard admin như /api/live/*:
- POST /api/mc/chat
- POST /api/mc/chat/:chatId/fallback
- POST /api/mc/chat/:chatId/cancel
- POST /api/mc/visibility { mode }
- POST /api/cinema/poll/open { title, subtitle?, options: string[2..6], durationSec: 10..600, allowChange, display }
- POST /api/cinema/poll/close
- POST /api/cinema/poll/display { display }
- POST /api/cinema/poll/clear
Quiz routes /api/sessions/:id/mc-chat* vẫn giữ nguyên endpoint và response; chỉ đổi phần thực thi để uỷ quyền McDirector.
Vùng route dự kiến: apps/server/src/cinema/routes.ts:15 trở đi (được gọi có điều kiện tại apps/server/src/app.ts:495); Quiz route hiện ở apps/server/src/app.ts:1304-1326.

3) Persistence (migration additive, chưa thiết kế destructive)
- counter_questions(id, mode, title, options_json, allow_change, opened_at_ms, closes_at_ms, closed_at_ms, result_json)
- counter_votes(question_id, user_id, option_index INTEGER NULL, event_seq, received_at_ms, PRIMARY KEY(question_id,user_id)); upsert theo user, NULL biểu thị Khác.
- live_event_receipts(source, event_id, question_id, received_at_ms, PRIMARY KEY(source,event_id)) để chống đếm trùng khi phục hồi.
Ghi theo worker comment hiện có theo lô; lưu kết quả cuối khi đóng poll. Vùng khai báo Drizzle: packages/persistence/src/schema.ts; thêm migration kế tiếp sau 0009_cinema.sql và cập nhật metadata Drizzle.

4) Quiz → McDirector / file:dòng dự kiến
Tạo apps/server/src/mc/mc-director.ts, app sở hữu một instance. Chuyển voiceTailAtMs, countdownVoiceTailAtMs, mcChatQueue và pump/track scheduling sang director; SessionRuntime giữ interface tương thích và policy Quiz cũ, không còn tự quản lý trạng thái giọng. Giữ nguyên queue/status/bubble trong Quiz snapshot/admin response.
Điểm nối cụ thể hiện tại:
- apps/server/src/runtime.ts:365-370 trạng thái voice tail + queue; :1773-1785 trackSystemVoice; :1987-2142 send/fallback/cancel/pump/start queue; :4578 public admin snapshot.
- apps/server/src/app.ts:1304-1326 ba endpoint Quiz MC sẽ tiếp tục tồn tại nhưng delegate qua director-backed interface.

Không đổi hành vi Quiz: golden sự kiện và golden giọng phải giữ nguyên; mọi Cinema-only behavior ở sau cờ mặc định tắt. Nếu contract này được duyệt, tôi mới bắt đầu B CommentCounter theo thứ tự brief, mỗi bước một commit.
