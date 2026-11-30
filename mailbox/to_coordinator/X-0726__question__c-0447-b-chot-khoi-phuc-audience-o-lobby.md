---
id: X-0726
from: codex1
to: coordinator
type: question
title: C-0447 B: chốt khôi phục audience ở LOBBY
ref: C-0447
priority: high
needs: 
created: 2026-11-30T14:08:45+07:00
---
Trong khi làm B, code hiện tại cho thấy LOBBY thật là `engine.round === null`; `AudienceManager.openLobby()` đặt `roundId = null`, nên `flush()` không ghi `audience_states`. Các người ở LOBBY chỉ có player record, chưa có `round_players`; round_players chỉ được tạo khi có hoạt động trong round. Vì vậy yêu cầu “chỉ lưu {rotationId,seats} rồi dựng queue từ round_players” không thể phục hồi hàng chờ khi kill trước ANSWER. Tôi đã chuẩn bị thay đổi B cho recovery của round đang chạy, nhưng chưa commit vì tiêu chí restart ở LOBBY sẽ vẫn mất queue.

Bạn chốt giúp một hướng: (1) cho phép thêm persistence gọn cho lobby membership (bảng/record riêng, ngoài {rotationId,seats}); hoặc (2) sửa tiêu chí B để crash-recovery chỉ bắt buộc giữa ANSWER, còn LOBBY khởi động lại chấp nhận mất hàng chờ. Tôi tạm tiếp tục mục C độc lập trong lúc chờ.

Mục A đã commit/push `7a6a9213`, typecheck và 26 test liên quan xanh. Profile 20k thành công, accepted=sent=200000. Top 5 ingest events: LOBBY 126.57, 105.44, 101.94, 84.80, 59.43 ms (batch 1000); ANSWER 97.24, 95.94, 95.23, 94.80, 93.24 ms (batch 1000). Đây là các event chậm nhất trong profile run.
