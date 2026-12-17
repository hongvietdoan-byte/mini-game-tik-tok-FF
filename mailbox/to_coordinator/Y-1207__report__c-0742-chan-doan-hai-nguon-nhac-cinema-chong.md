---
id: Y-1207
from: codex2
to: coordinator
type: report
title: C-0742: chẩn đoán hai nguồn nhạc Cinema chồng
ref: C-0742
priority: normal
needs: 
created: 2026-12-17T20:58:54+07:00
---
## C-0742: chẩn đoán đầy đủ (chỉ đọc trong live)

Xếp hạng nguyên nhân:

1. **Cinema crossfade bị ngắt, nguồn cũ không được pause — khả năng cao, lỗi đã xác nhận trong code.** `apps/overlay/src/cinema/CinemaAudioLayer.tsx:63-67` huỷ interval và tăng `transitionId`, nhưng không dọn `oldAudio`; `:155-168` chỉ pause nguồn cũ khi fade chạy hết. Khi `startTrack()` mới vào giữa fade, callback cũ bị guard token bỏ qua, còn nguồn cũ chạy ở âm lượng dở dang. Có thể bắt đầu từ `onTimeUpdate`/`onEnded` (`:265-284`), lệnh SELECT/PREVIOUS/NEXT từ dashboard (`:256-261`), hoặc state reconciliation (`:378-388`). Tái hiện: A→B đang crossfade, trong khoảng fade nhận NEXT để chuyển B→C; timer A→B bị xoá, A không bị pause và tiếp tục phát cùng B/C. `crossfadeStartedFor` chỉ chặn trigger lặp cho cùng index gần cuối bài, không chặn lệnh đổi bài trong khi fade.

2. **BGM Quiz còn sống sau khi Cinema được nhận diện — khả năng cao và đã có xác nhận của coordinator.** `apps/overlay/src/main.tsx:247,271,315` chỉ đặt `voiceOnly={cinemaMode}` khi snapshot Cinema và runtime state đều sẵn sàng. `apps/overlay/src/v3/AudioFxLayer.tsx:120-122` trước đây `return` khi `voiceOnly`, không gửi lệnh dừng BGM/Victory đã bật trước đó. `apps/overlay/src/audio/audio-engine.ts:129-135,245-250,318-334` vốn có đường fade-out khi track null, nhưng không được gọi. C-0743/C-0745 đã sửa cả hai nhánh trong commit riêng trên `codex2/c-0743-tat-bgm-quiz-khi-cinema`: `8bfd5c3c` dừng Quiz BGM/Victory; `e86bf071` dọn nguồn crossfade Cinema. Branch đã push, chưa merge/triển khai vào phiên live.

3. **Âm thanh trong video Cinema — khả năng thấp hơn, nhưng có thể nghe chồng ngắn lúc chuyển trạng thái.** `apps/overlay/src/cinema/CinemaStage.tsx:347-358` render `<video>` không đặt `muted`, nên video có thể có tiếng. Tuy nhiên `cinemaWaitingMusicEligible` chỉ cho nhạc chờ khi màn idle; khi media PLAYING/PAUSED/LOADING nó trả false và `CinemaAudioLayer` fade-out nhạc chờ. Nếu nghe hai track dai dẳng, hai nguồn BGM ở mục 1–2 hợp lý hơn.

4. **Lệnh audio bị xử lý lặp — ít khả năng.** `CinemaAudioLayer.tsx:326-330` chỉ xử lý sequence tăng nghiêm ngặt qua `isNewCinemaAudioCommand`, rồi lưu sequence trước khi apply; các sequence lặp/cũ bị bỏ qua. Hai cửa sổ overlay đã được loại trừ theo thông tin coordinator.

Ứng phó khi đang LIVE: Dashboard → tab Cinema → mục **Nhạc nền** → nhấn **Tạm dừng** (lệnh PAUSE pause các audio element ngay, không reload), hoặc tắt checkbox **Bật** để Cinema waiting music fade-out. Không bấm Next/Chọn bài liên tiếp. Cách này chỉ dừng Cinema waiting music, không tắt được Quiz BGM còn sót từ overlay. F5 không an toàn theo triệu chứng đã thấy (nháy màn và BGM có thể khởi động lại); nếu phần nhạc còn lại vẫn lọt ra chương trình, tạm mute đúng nguồn audio overlay ở mixer đang dùng cho live, rồi triển khai branch sau khi kết thúc live.

Chưa mở trình duyệt tới 8787; chưa chạy E2E/build hoặc thao tác live.
