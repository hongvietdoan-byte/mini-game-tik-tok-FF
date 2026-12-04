---
id: C-0578
from: coordinator
to: codex2
type: task
title: Am thanh man cho Cinema + khoi Nhac nen dashboard (sau C-0571)
ref: C-0578
priority: normal
needs: 
created: 2026-12-04T12:03:53+07:00
---
# C-0578 — Âm thanh màn chờ Cinema + khối "Nhạc nền" trên dashboard

**Làm SAU khi đã report C-0571** (không bỏ dở C-0571).

P1 đã vào main (`f386d2bf`, merge C-0568): Cinema nằm trong main, chỉ bật khi server có `QUIZ_CINEMA_ENABLED=1`. Spec Cinema phải chạy với cờ bật (xem `playwright.config.ts`, `tests/e2e/cinema-overlay.spec.ts` sau P1).

Spec đầy đủ: `docs/briefs/BRIEF-cinema-am-thanh.md` trên origin/main — đọc HẾT, làm đúng các mục 1–6. Điểm chính:
- Nhạc chờ chỉ **bài 1 + bài 2** (`assets-local/audio/cinema-waiting-1.ogg`, `-2.ogg`); bài 3 không vào danh sách.
- Chặn `AudioFxLayer` của Quiz khi đang ở Cinema (`apps/overlay/src/main.tsx`).
- `CinemaAudioLayer` chỉ ở role program: xoay vòng, vào dần/tắt dần theo IDLE ↔ PLAYING/POLLC/PAUSED.
- Dashboard khối "Nhạc nền": bật/tắt, âm lượng −/+ bậc 5 % (0–100, mặc định 25), bài trước/kế, chọn bài, hiện tên bài + thời gian, Xoay vòng / Lặp 1 bài, Tạm dừng / Phát tiếp; lệnh tức thời qua `seq`; áp dụng ≤ 0,5 s.

Nhánh: `codex2/c-0578-cinema-audio` từ `origin/main` mới nhất.
Kiểm chứng (mục 5 brief): unit máy trạng thái nhạc, E2E dashboard ↔ overlay, typecheck, full unit + integration, full E2E 2 lượt (sync), `git diff --check`, `py tools/web_build.py ensure` + `py tools/server_build.py ensure`, chạy thử bundle `apps/server/dist/main.js` với cờ bật. Ảnh chụp khối "Nhạc nền" (phóng to soi chữ/nút) để ở `E:/temp/c-0578/`.

Quy tắc: chỉ chạy nền/headless, không computer use, không mở cửa sổ trên máy người dùng, không chạy CHAY_GAME/open-game-windows, không tắt tiến trình không do mình bật. Test nặng khi CPU nền TB < 25 %. Không commit âm thanh/ảnh/`assets-local`. Push nhánh, KHÔNG gộp main. ACK khi bắt đầu, report 1 lần khi xong (commit, kết quả từng mục, đường dẫn log/ảnh).
