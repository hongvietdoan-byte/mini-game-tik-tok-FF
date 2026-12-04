---
id: C-0589
from: coordinator
to: codex1
type: task
title: P2 Cinema: tách LiveSession + Audience (gửi note thiết kế trước)
ref: C-0568
priority: normal
needs: 
created: 2026-12-04T22:35:59+07:00
---
## P2 — Tách LiveSession + Audience (Plan lõi chung, mục 5)

Plan đã duyệt: `docs/briefs/PLAN-loi-chung-quiz-cinema.md` (đọc mục 1, 2, 4b, 5). P1 đã ở main (`QUIZ_CINEMA_ENABLED`, mặc định tắt). Làn Codex 1 = lõi server.

## Hiện trạng (coordinator đã soi)
- Adapter TikTok chỉ được tạo và nối khi mở phiên Quiz:
  - tim Cinema nối ở `app.ts:1136` (mở phiên) và `app.ts:1524` (khôi phục), qua `sessionAdapter.onLike` → `cinema.ingestLike`;
  - bình luận, chống trùng `eventId`, người chơi/chibi nằm trong `SessionRuntime` (`runtime.ts`, 4.664 dòng) và `audience.ts`.
- Hệ quả (ghi nhận từ P1): khi bật cờ Cinema mà chưa có phiên Quiz thì không có tim/bình luận, và `features.cinema` không tới UI (WS chỉ gửi snapshot khi có runtime).

## Mục tiêu
1. **`LiveSession`** (file mới, ví dụ `apps/server/src/live/live-session.ts`) giữ vòng đời kết nối live, độc lập với game:
   - mở/đóng/khôi phục adapter;
   - phát sự kiện `comment`, `like` (đơn và theo lô), `viewerCount` cho các bên đăng ký;
   - chống trùng `eventId` một chỗ duy nhất;
   - ghi bình luận qua worker như hiện tại;
   - đếm số liệu cho mục 4b: bình luận/s, tim/s, độ trễ hàng đợi ghi. Chỉ cần getter, chưa cần UI hay WS.
2. **`Audience`**: tách người chơi + gán chibi ra khỏi `SessionRuntime` thành dịch vụ dùng chung, có cache RAM player → chibi thay cho truy vấn quét bảng `latestCharacterOf`.
3. `SessionRuntime` (Quiz) và `CinemaRuntime` đều **đăng ký** vào `LiveSession`, không tự nối adapter.
4. Bật cờ Cinema thì nhận được tim + bình luận mà không cần mở phiên Quiz, và `features.cinema` tới UI cả khi chưa có phiên Quiz.

## Không được đổi
- Hành vi Quiz: thứ tự sự kiện, chấm điểm, chống trùng, khôi phục sau tắt server, preflight, MC, contract `PublicSnapshot`.
- Cờ Cinema tắt thì mọi thứ như main hiện tại.
- Không sửa `apps/overlay`, `apps/dashboard` (làn Codex 2); nếu cần đổi contract thì gửi coordinator trước.

## Cách làm
- **Bước A, gửi trước khi code (dạng note):**
  - sơ đồ lớp và luồng sự kiện;
  - danh sách hàm/dòng sẽ dời ra khỏi `runtime.ts`, `app.ts`, `audience.ts`;
  - cách giữ thứ tự sự kiện và khôi phục;
  - danh sách test mới.
  Coordinator duyệt rồi mới làm bước B.
- **Bước B:** tách theo từng commit nhỏ. Mỗi commit typecheck và unit đều qua.

## Ca biên bắt buộc có test
- Trùng `eventId` qua lần khôi phục (restart giữa chừng).
- Đổi QUIZ ↔ CINEMA giữa chừng: không mất hoặc nhân đôi sự kiện, không rò listener.
- Đóng phiên Quiz khi đang Cinema: tim vẫn chạy.
- Adapter mất kết nối rồi nối lại.
- Cờ tắt thì không có listener tim.
- Chibi cache đúng khi người chơi đổi nhân vật.

## Số đo (chứng minh Quiz không chậm đi)
- Bench Quiz 5k: `node tools/run_mock_round_bench.mjs --players 5000 --questions 15`, chạy trước và sau khi tách, cùng máy, CPU nền trung bình < 25 %. Report so stall, commitLag p99, event-loop p99; sai khác ≤ 10 %.
- Unit cho cache chibi: 20k người, tra cứu O(1).

## Test
- typecheck, full unit + integration.
- Full E2E 2 lượt.
- Bundle smoke `apps/server/dist/main.js` với cờ 0 và 1, có thêm ca cờ 1 + chưa mở phiên Quiz: thả tim mock tới ghế.
- `git diff --check`.

## Xong khi
- Nhánh `codex1/c-0589-p2-live-session` từ `origin/main`, push, 1 report.
- Không commit ảnh/log; artifact để ở `E:/temp/c-0589/`.
- Dọn tiến trình và thư mục tạm của mình.
- Coordinator soát rồi xin người dùng duyệt gộp (chỉ lúc không live).

**Quy tắc máy:** chỉ chạy nền/headless; không computer use, không mở cửa sổ trên máy người dùng, không chạy CHAY_GAME/open-game-windows, không tắt tiến trình không do mình bật. Test nặng khi CPU nền trung bình < 25 %; Codex 2 đang chạy E2E C-0586, xếp lượt nếu cần.
