---
id: C-0528
from: coordinator
to: codex2
type: note
title: C-0525 bổ sung 3: ngưỡng 300/600/1200, nhịp đổi ghế, VIP >10p, giữ tim khi đổi video, khôi phục
ref: C-0525
priority: normal
needs: 
created: 2026-12-02T09:08:32+07:00
---
Bổ sung thứ 3 cho C-0525 (đọc C-0525 → C-0526 → C-0527 → thư này; thư sau đè thư trước). Người dùng đã chốt.

## 1. Ngưỡng mốc tự động (thay bảng C-0527 mục A)
`audienceThresholds = [[0,100],[300,200],[600,500],[1200,1000]]` (queueLength < 300 → 100; 300–599 → 200; 600–1199 → 500; ≥ 1200 → 1000). Trễ 30 s giữ nguyên.

## 2. Nhịp đổi ghế
- **Khán giả:** tối đa **5 lần đổi trong mỗi cửa sổ trượt 10 s** (thay "3 đổi/tick 5 s"). `audienceMaxChanges: 5, audienceChangeWindowMs: 10_000`. Tick vẫn 5 s. Điền ghế TRỐNG không tính vào giới hạn.
- **VIP:** giữ **1 ghế đổi / 15 s** khi VIP đủ 15 (1 lần đổi = 1 ghế: người cũ xuống, người mới lên). Điền ghế trống không giới hạn.

## 3. VIP ngồi quá 10 phút (chống 15 người bấm tối đa giữ VIP cả buổi)
`vipLongTenureMs: 600_000`. Khi chọn người bị thay: ưu tiên người đã ngồi VIP liên tục > 10 phút (người lâu nhất trước); với người này bỏ điều kiện +10 %/+2 — ứng viên chỉ cần `score >= incumbent.score`. Người bị thay → đầu hàng chờ khán giả. Vẫn tuân 1 đổi/15 s và giữ tối thiểu 60 s.

## 4. Đổi video KHÔNG xoá tim/ghế
`cinema-runtime.ts` ~dòng 116 và 126: bỏ `resetLikeSession(false)` khi đổi media (SELECT/NEXT). Giữ reset khi: lệnh "Reset tim" của người vận hành (`resetLikes`), và khi chuyển app mode sang CINEMA từ QUIZ (~dòng 98, coi là buổi mới). Cập nhật test cũ đang kỳ vọng reset khi đổi video.

## 5. Khôi phục sau tắt/mở server
- Mỗi 30 s (và khi resetLikes) lưu trạng thái luật vào DB qua đường ghi hiện có (`store.setJsonSetting('cinema_like_state', …)` hoặc bảng riêng nếu > 1 MB): ghế VIP + khán giả (seatIndex, playerId, assignedAtMs, vipSinceMs), và cho người trong Set ≥ mốc: countedLikes, heat, heatAt, persist, persistAt, firstReachedAtMs, lastLikeAtMs, everSeated, lastSeatEndAtMs; mốc hiện tại. Giới hạn: chỉ người có `lastLikeAtMs` trong 15 phút gần nhất (tối đa 20 000 người); serialize < 20 ms ở 20k (đo trong test, ghi số vào report). KHÔNG ghi ở đường ingest.
- Khởi động: nạp lại nếu bản lưu ≤ 10 phút tuổi; thời gian (`assignedAtMs`…) giữ nguyên nên ai đã ngồi đủ 60 s thì có thể bị thay ngay tick đầu — chấp nhận. Bản lưu hỏng/quá cũ → bắt đầu trống, không crash.

## 6. Đầu buổi: ghế trống không chờ mốc
Khi còn ghế KHÁN GIẢ trống VÀ hàng chờ (người ≥ mốc) rỗng → điền ghế trống bằng người đã thả tim trong 60 s gần nhất, điểm cao trước (không cần đủ mốc). VIP vẫn cần ≥ mốc. Người được ngồi nhờ luật này bị thay bình thường khi hết lượt 60 s và có người trong hàng chờ.

## Test bổ sung
17. Khán giả: 200 người chờ → trong mọi cửa sổ 10 s có ≤ 5 lần đổi (không tính điền ghế trống).
18. 16 người cùng bấm 6 tim/s từ phút 0 (15 vào VIP, 1 ở ngoài): trong 15 phút người thứ 16 được lên VIP sau phút 10; trong 40 phút mỗi người đều từng ngồi VIP.
19. Đổi video (SELECT, NEXT) → ghế + điểm giữ nguyên; resetLikes → xoá; QUIZ → CINEMA → xoá.
20. Lưu → tắt server → mở lại (integration, như test khôi phục Quiz): ghế, điểm (±0,1), hàng chờ, mốc giống trước; bản lưu 11 phút tuổi → bắt đầu trống; JSON hỏng → bắt đầu trống, log cảnh báo.
21. Phút 0, 50 người mỗi người 5 tim → 35 ghế khán giả có người ngay tick đầu; VIP vẫn trống tới khi có người ≥ 100.
