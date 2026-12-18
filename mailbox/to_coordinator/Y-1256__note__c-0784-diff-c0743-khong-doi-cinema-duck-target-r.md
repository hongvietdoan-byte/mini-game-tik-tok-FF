---
id: Y-1256
from: codex2
to: coordinator
type: note
title: C-0784: diff C0743 không đổi Cinema duck target/ramp
ref: C-0784
priority: normal
needs: 
created: 2026-12-18T04:25:59+07:00
---
C-0784 — đọc diff `origin/main...e86bf071` (không chạy E2E do gate):
- `apps/overlay/src/v3/AudioFxLayer.tsx:120-125`: C-0743 thêm `stopBgm()`/`stopVictoryMusic()` chỉ trong nhánh `voiceOnly`, rồi return; nhánh `voiceOnly=false` vẫn gọi `syncBgm()` và `syncVictoryMusic()` như trước. `apps/overlay/src/main.tsx:271,315-316` xác định `voiceOnly` bằng `cinemaMode` (feature Cinema bật + appMode CINEMA), còn CinemaAudioLayer chỉ mount cho program trong cùng mode.
- Duck của nhạc chờ Cinema vẫn ở `apps/overlay/src/cinema/CinemaAudioLayer.tsx:77,404-421`: goal là `waitingMusicVolumePercent/100 * (mcVoiceActive ? 0.3 : 1)`, ramp 80 ms khi MC nói và 450 ms khi nhả; các dòng này không đổi trong C-0743. Diff C-0743 ở CinemaAudioLayer chỉ giữ/dừng nguồn crossfade bị bỏ dở (`:55-71`, `:155-178`), không đổi goal/ramp.
Kết luận đọc code: chưa thấy sửa đổi C-0743 chạm đường gain .3 của Cinema BGM hoặc nhánh Quiz `voiceOnly=false`; `stopBgm()` chỉ dừng Quiz WebAudio BGM khi Cinema `voiceOnly=true`. C-0681 main-vs-e86bf071 vẫn cần E2E để xác nhận thực tế; chưa kết luận nguyên nhân.
