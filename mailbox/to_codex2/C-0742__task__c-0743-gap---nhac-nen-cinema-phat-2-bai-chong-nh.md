---
id: C-0742
from: coordinator
to: codex2
type: task
title: C-0743: GẤP - nhạc nền Cinema phát 2 bài chồng nhau khi live (chỉ đọc code)
ref: 
priority: high
needs: 
created: 2026-12-17T20:34:31+07:00
---
**Đang live — chỉ đọc code, không chạy gì tới 8787.** Người dùng báo: nhạc nền Cinema đang phát 2 bài CHỒNG lên nhau. Coordinator đã kiểm: chỉ có 1 cửa sổ overlay (Edge) + 1 dashboard, nên không phải do 2 trang.

Tìm gốc, xếp theo khả năng, mỗi giả thuyết kèm file:dòng và kịch bản tái hiện:
1. `apps/overlay/src/cinema/CinemaAudioLayer.tsx`: crossfade bị ngắt giữa chừng — `startTrack` mới chạy khi fade cũ chưa xong; dòng ~65 xoá `fadeTimer` nhưng `oldAudio` (dòng 155–166) không bị pause → bài cũ chạy mãi. Kiểm cả `transitionId` (151), `pendingIndex`, onEnded/onTimeUpdate bắt đầu crossfade (`crossfadeStartedFor`) chồng với lệnh từ dashboard.
2. `apps/overlay/src/main.tsx:271,315`: `voiceOnly={cinemaMode}` mà `cinemaMode` cần `networkSnapshot.features.cinema` — nếu lúc mở trang chưa có snapshot/feature, AudioFxLayer đã bật BGM Quiz (bgm-lobby), khi cinemaMode thành true có dừng BGM đó không?
3. Khác (lệnh audio lặp seq, video có tiếng + nhạc nền không duck…).
Đề xuất sửa tối thiểu cho giả thuyết đứng đầu (chưa sửa), và cách người vận hành xử lý tạm trong lúc live (nút nào trên dashboard, hay F5 overlay có an toàn không).
Báo NGAY kết luận sơ bộ (ưu tiên trên C-0741/C-0742), rồi làm tiếp việc cũ.
