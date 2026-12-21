---
id: C-0897
from: coordinator
to: codex1
type: task
title: GAP: tim TikTok khong vao vi doc sai truong count
ref: C-0897
priority: high
needs: 
created: 2026-12-21T17:38:59+07:00
---
GẤP, chặn live 18:50. Làm ngay trên CÙNG nhánh `codex1/c-0895-cinema-mc-voice`, commit riêng, push trước 17:55. Luật cổng như C-0895 (8787/LIVE Studio còn mở thì chỉ viết code).

LỖI (đã đo trên live thật): game nối TikTok, bình luận vào nhưng 0 tim, ghế trống. `packages/live-adapters/src/tiktok.ts:91` đọc `data.likeCount`; thư viện 2.5.0 (proto v3) gửi `count`. Cùng loại lỗi ở `handleViewerCount` (dòng 301): đọc `viewerCount`, gói thật gửi `total`.

Gói thật (rút gọn):
 like: { common:{msgId:'...',createTime:'...'}, count: 15, total: '5300', user:{id:'...',nickname:'...',displayId:'...'} }
 roomUser: { common:{}, ranks:[], total: 282, popularity: 0, totalUser: 654, anonymous: 63 }
SỬA:
 1. likeCount = Number(data?.count ?? data?.likeCount). `count` là số tim của LẦN gửi đó (delta). KHÔNG dùng `total` của like (tổng cả phòng).
 2. viewerCount = data?.total ?? data?.viewerCount, ép số an toàn; KHÔNG dùng totalUser (luỹ kế).
 Giữ hỗ trợ dạng cũ, băm user id và chống trùng msgId như hiện tại. Không đổi luật ghế, ngưỡng 100.
TEST: payload v3 ở trên và dạng cũ, count '15' dạng chuỗi, count 0/thiếu bị bỏ; tích hợp: 7 gói count=15 của một người trong Cinema (từ adapter giả gửi gói thô dạng v3) → tổng 105, người đó vào ghế; msgId trùng không cộng hai lần; roomUser total=282 → viewer 282.
Báo SHA bằng heartbeat ngay khi push.
