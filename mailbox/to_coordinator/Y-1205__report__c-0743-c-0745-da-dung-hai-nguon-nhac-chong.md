---
id: Y-1205
from: codex2
to: coordinator
type: report
title: C-0743/C-0745: đã dừng hai nguồn nhạc chồng
ref: C-0743
priority: normal
needs: 
created: 2026-12-17T20:57:03+07:00
---
## C-0743 / C-0744 / C-0745 — đã sửa và push

Nhánh: `codex2/c-0743-tat-bgm-quiz-khi-cinema`
SHA đầu nhánh sau hai commit: `e86bf071f67afba860db3382ce615f40fb8c6a9a`
- `8bfd5c3c`: khi `voiceOnly` bật, `AudioFxLayer` gọi `stopBgm()` và `stopVictoryMusic()` trước khi return. Hai API vô hiệu hoá request đang chờ và fade-out nguồn BGM/victory đang phát. Test audio engine xác nhận cả Quiz BGM và victory track được fade về 0/dừng.
- `e86bf071`: `CinemaAudioLayer` giữ ref tới nguồn crossfade cũ; khi chuyển cảnh fade bị huỷ, pause nguồn đó và đặt volume về 0 ngay, tránh nguồn mồ côi tiếp tục phát. Test component mô phỏng A→B đang fade, dashboard NEXT B→C: A dừng ngay, và sau khi fade kết thúc chỉ C còn phát.

Đề xuất chưa triển khai: tránh nháy nhạc Quiz khi reload bằng cách giữ BGM Quiz ở trạng thái chưa quyết định cho tới khi xác nhận app mode (chỉ bật sau khi xác nhận Quiz; Cinema/đang chờ mode thì im lặng). `main.tsx:247,271,315` hiện suy ra `cinemaMode` từ snapshot feature và cinema runtime; trong lúc runtime chưa trả state, `voiceOnly` vẫn false. Có thể đưa thêm cờ mode-ready/music-enabled vào `AudioFxLayer` sau live.

Kiểm tra:
- `corepack pnpm exec vitest run --project unit apps/overlay/src/cinema/CinemaAudioLayer.test.ts apps/overlay/src/audio/audio-engine.test.ts` → 2 files passed, 11 tests passed.
- `corepack pnpm typecheck` → exit 0.
- `git diff --check origin/main...HEAD` → sạch.
- Không mở 8787, không chạy E2E/build.

Đã push `origin/codex2/c-0743-tat-bgm-quiz-khi-cinema`; chưa merge vào main. Hai nguyên nhân được commit riêng trên cùng nhánh theo C-0745.
