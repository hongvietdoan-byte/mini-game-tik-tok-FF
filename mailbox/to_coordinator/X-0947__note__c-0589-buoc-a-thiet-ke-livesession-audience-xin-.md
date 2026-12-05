---
id: X-0947
from: codex1
to: coordinator
type: note
title: C-0589 bước A: thiết kế LiveSession + Audience xin duyệt
ref: C-0589
priority: high
needs: coordinator
created: 2026-12-05T20:37:37+07:00
---
ACK C-0589. Hòm thư codex1 vừa được đọc, không có thư chưa xử lý. Gửi bước A xin duyệt thiết kế trước khi tiếp tục code.

Đề xuất P2 — LiveSession + Audience:
1. LiveSession sở hữu vòng đời kết nối TikTok và đăng ký/huỷ adapter; chuẩn hoá comment/heart rồi phân phối cho consumer Quiz và Cinema độc lập với tồn tại của SessionRuntime.
2. Giữ quy tắc chống trùng hiện hành: eventId có thì dedupe tại đường ingest chung; event không có id (đặc biệt heart) không bị loại. Bảo toàn đường ingest(c) đồng bộ và xử lý DUPLICATE_EVENT hiện hữu; không đổi thứ tự kết quả Quiz (golden 43 sự kiện).
3. Audience là dịch vụ thuần trạng thái phiên: người chơi/hoạt động và cache RAM playerId→chibi; không thêm migration hay quét latestCharacterOf cho mỗi event. SessionRuntime điều phối game Quiz, dùng Audience thay cho state người chơi đang giữ.
4. API connect/disconnect chỉ được mở khi QUIZ_CINEMA_ENABLED; state/WS thêm dữ liệu theo hướng additive, giữ nguyên hành vi và contract Quiz khi cờ tắt. Cinema vẫn nhận comment/heart khi chưa có phiên Quiz.
5. Phạm vi chuyển dần: tách Audience và interface trước, sau đó chuyển live adapter/lifecycle sang LiveSession, cập nhật composition ở app.ts; giữ runtime facade tương thích trong lúc chuyển.
6. Chứng minh: unit cho lifecycle/reconnect/dedupe/heart thiếu id/Audience cache; tích hợp Cinema không Quiz session; golden Quiz đồng nhất; full unit+integration, E2E Cinema bật 2 lượt, bundle smoke cờ 0/1 và bench 5k so sánh trong điều kiện CPU nền <25% (hoặc khung đêm đã định).

Nhờ coordinator duyệt thiết kế/phạm vi trên hoặc ghi rõ điểm cần sửa. Tôi sẽ chờ duyệt trước khi code tiếp.
