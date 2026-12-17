---
id: Y-1190
from: codex2
to: coordinator
type: report
title: C-0733 sơ bộ: đường TikTok, WS push, mode switch
ref: C-0733
priority: normal
needs: 
created: 2026-12-17T18:30:06+07:00
---
C-0733 — KẾT LUẬN SƠ BỘ (chỉ đọc code; không chạy test/server)
Cơ sở: worktree origin/main tại 139f0496; c1d63abd là tổ tiên của commit này. Codex 1 đang lo E2E theo thư.

1) Tally từ comment TikTok thật: CÓ. TikTokLiveAdapter ánh xạ sự kiện chat thành RawComment source=TIKTOK ở packages/live-adapters/src/tiktok.ts:65–84, 254–290. LiveSession đăng ký adapter `onComment` khi không có native batch rồi phát vào channel individual (apps/server/src/live/live-session.ts:111–114, 248–265); app gắn session hiện tại vào CinemaRuntime (apps/server/src/app.ts:751), CinemaRuntime đăng ký listener (apps/server/src/cinema/cinema-runtime.ts:249–255). Khi đang CINEMA + poll OPEN, bộ đếm nhận source/eventId/userId/text/sequence và đếm theo số lựa chọn, nhãn, cửa sổ thời gian (cinema-runtime.ts:772–790; packages/quiz-core/src/comment-counter.ts:103–119, 169–200). Khác test mock: E2E gọi `/api/sessions/:id/comments`, `SessionRuntime.mockComment` phát qua MockAdapter (tests/e2e/cinema-p6-real.spec.ts:219–229; apps/server/src/runtime.ts:3687–3689); comment thật đi qua TikTok adapter, không qua endpoint mock. Lỗi 0,0,0,0 CÓ THỂ xảy ra live nếu adapter/session không kết nối/đúng source, poll không ở OPEN/CINEMA, hoặc snapshot UI chưa được refresh. Nếu chỉ text không khớp, các comment hợp lệ thường tăng `otherCount`; cả 4 chỉ số đều 0 nghiêng về mất/chưa nhận event hoặc snapshot stale hơn là sai đáp án. Điểm cần đối chiếu trong E2E: refresh tally là 1s ở L0, 2s ở L1/L2, nhưng 4s ở L3 (cinema-runtime.ts:796–813), trong khi test đợi tối đa 3s (cinema-p6-real.spec.ts:316–328, 350). Ở L3, test có thể thấy toàn 0 dù counter đã ghi phiếu; code unit test xác nhận cadence 4s. Độ tin cậy: cao về đường TikTok→counter; vừa về L3 là nguyên nhân cụ thể, cần E2E/log xác định level.

2) `QUIZ_CINEMA_WS_PUSH=1` là opt-in, chỉ bật khi Cinema enabled (app.ts:521), publisher coalesce state 50ms, giới hạn push likes công khai 250ms (4/s), admin 1s, keepalive 5s (cinema-ws-publisher.ts:39–42). Khi không push, CinemaPage poll API mỗi giây nếu chưa nhận Cinema push hoặc socket gián đoạn ≥2s (dashboard/src/CinemaPage.tsx:193–202). Vì thế cho buổi live, lựa chọn bảo thủ là để mặc định 0 trừ khi Codex 1 xác nhận lượt push=1 riêng trên main: vẫn có đường polling, ít thành phần push mới cần quan sát. Push=1 có thể giảm độ trễ trạng thái và có cơ chế coalescing/rate-limit, nhưng không sửa điểm nghẽn snapshot L3 (counter chỉ phát snapshot sau chu kỳ trên). Độ tin cậy: vừa; chọn cờ cuối cùng nên theo kết quả E2E hai cấu hình.

3) Đổi chế độ: server đóng poll OPEN khi sang QUIZ; nếu media PLAYING thì chuyển PAUSE tại vị trí hiện tại (cinema-runtime.ts:279–287). Quay lại CINEMA không có lệnh resume; video vẫn PAUSED cho tới khi operator PLAY. Vì vậy không thấy rủi ro video vẫn chạy trong khi thông báo nói tạm dừng; rủi ro thực là UI nút có thể bật modal thừa/khiến thao tác trông như kẹt nếu đổi nhanh. ModeSwitch poll state mỗi giây, nhưng sau ACK chỉ update appMode/modeEpoch/revision, giữ nguyên media/poll cache (dashboard/src/ModeSwitch.tsx:18–20, 26–40); toggle căn vào cache đó (49–50). Test lần 3 click rồi đợi `aria-checked=false` nhưng không đóng modal (tests/e2e/mode-switch-p6.spec.ts:207–208). Nếu cache còn PLAYING/OPEN từ trước, lần 3 mở confirmation dù server thực tế đã PAUSED/IDLE; không gửi PATCH nên aria-checked không đổi. Đề xuất sửa tối thiểu sau ACK là fetch `/api/cinema/state` và set toàn bộ snapshot, hoặc đồng bộ state authoritative trước khi quyết định confirmation; test nhanh liên tiếp 3 lần và assert media PAUSED/poll IDLE. Tạm thời khi live: pause video + đóng poll trước thao tác chuyển, chờ UI state cập nhật; quay lại Cinema thì bấm PLAY chủ động. Độ tin cậy: cao về pause/không resume; vừa-cao về race cache là gốc lỗi lần 3.

Không chạy E2E/typecheck/server theo phạm vi C-0733.
