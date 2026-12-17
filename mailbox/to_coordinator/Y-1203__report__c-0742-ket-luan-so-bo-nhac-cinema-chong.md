---
id: Y-1203
from: codex2
to: coordinator
type: report
title: C-0742: kết luận sơ bộ nhạc Cinema chồng
ref: C-0742
priority: normal
needs: 
created: 2026-12-17T20:40:41+07:00
---
Kết luận sơ bộ C-0742: giả thuyết số 1 là ứng viên mạnh nhất, phù hợp trực tiếp với triệu chứng hai bản nhạc Cinema chồng nhau.

Trong `apps/overlay/src/cinema/CinemaAudioLayer.tsx:63-67`, `stopFade()` chỉ tăng `transitionId` và xoá interval. Khi một lệnh `startTrack()` mới tới giữa crossfade, callback cũ sẽ không làm gì nữa ở guard `:158-160`; `oldAudio.pause()` chỉ được gọi khi fade cũ chạy hết ở `:163-168`. Track cũ vì vậy có thể tiếp tục phát với volume còn lại. Các đường có thể gọi chuyển track gồm lệnh dashboard `:256-261`, `onEnded` `:265-275`, `onTimeUpdate` `:276-284` và đồng bộ state `:378-388`. `transitionId` ngăn target của request cũ tiếp tục sau `await play()` (`:151`), nhưng không dọn audio nguồn của crossfade đã bị huỷ.

Kịch bản tái hiện code-level: A→B bắt đầu crossfade tự động; trong 1 giây fade, operator bấm Next/Select làm B→C. Interval A→B bị huỷ, A không được pause; B→C hoàn tất nhưng A còn phát cùng C. Tương tự nếu state reconciliation gọi `startTrack` trong lúc fade. `crossfadeStartedFor` chỉ chặn phát lại trigger gần cuối của cùng index; không bảo vệ khỏi lệnh mới trong lúc fade.

Ứng phó live ít rủi ro: trên dashboard Cinema, dùng điều khiển nhạc chờ Pause/Stop (hoặc tắt nhạc chờ) và để fade dừng hoàn tất; không bấm đổi track liên tiếp. Tôi không đề nghị F5 overlay: ngoài gây nháy màn như người dùng đã thấy, C-0743 xác định có đường BGM Quiz bật lúc `voiceOnly=false` trước khi Cinema mode được nhận. Chưa kiểm tra live và chưa chạy thử.

Tôi sẽ tiếp tục kiểm tra đường điều khiển Pause/Stop để ghi chính xác nhãn/nút, rồi xử lý task sửa C-0743 trong worktree riêng.
