---
id: C-0568
from: coordinator
to: codex1
type: task
title: P1: dua Cinema vao main, an mac dinh, Quiz khong doi
ref: C-0532
priority: high
needs: 
created: 2026-12-03T21:44:13+07:00
---
# C-0568 — P1: đưa Cinema vào main, ẨN mặc định, Quiz không đổi

Plan đã duyệt: `docs/briefs/PLAN-loi-chung-quiz-cinema.md` (mục 5, P1). Người dùng đã duyệt giao diện Cinema (03/12).
Trước hết: X-0901 (C-0532 mở lại) đã nhận, ĐẠT, đóng C-0532. Không bench thêm.

## 1. Nguồn và nhánh
- Nhánh mới `codex1/c-0568-p1-cinema-main` từ `origin/main` mới nhất.
- Merge `origin/codex2/c-cinema-like-rules` đúng commit `f8e7cf35` (merge commit, không rebase/squash). Coordinator đã thử `git merge-tree`: không xung đột.
- Không lấy `codex1/c-0558-mc-voice-auth` vào nhánh này. Nếu C-0558 vào main trước khi bạn report thì merge main lại vào nhánh và chạy lại test ở mục 6.

## 2. Cờ bật Cinema (mặc định TẮT)
- Biến môi trường server `QUIZ_CINEMA_ENABLED=1` mới bật. Không đặt, hoặc khác `1`, là TẮT. CHAY_GAME và mọi script khởi động hiện có KHÔNG đặt cờ.
- Truyền cờ vào `buildApp` qua `AppOptions` (vd `cinemaEnabled?: boolean`) để test bật/tắt không phải sửa env toàn cục.

## 3. Khi cờ TẮT — Quiz phải y như main hiện nay
- Server (`apps/server/src/app.ts`): không đăng ký `/api/cinema/*` (gọi → 404); không nối listener tim (`unsubscribeCinemaLikes` giữ null); `PublicSnapshot` có `appMode: 'QUIZ'`, `cinema: null`. Mode lưu trong DB là `CINEMA` từ trước thì vẫn ép `QUIZ`, không ghi đè DB.
- Server cung cấp 1 trường cho UI biết cờ (vd `features.cinema: boolean` trong snapshot admin hoặc route health/config có sẵn); không thêm route mới chỉ để hỏi cờ.
- Dashboard (`apps/dashboard/src/main.tsx`): ẩn `ModeSwitch` và nút trang "Cinema"; `ModeSwitch` không được chạy `setInterval` gọi `/api/cinema/state` khi cờ tắt.
- Overlay (`apps/overlay/src/main.tsx`): `useCinemaState` không poll khi cờ tắt (hiện poll 500 ms vô điều kiện, `CinemaStage.tsx:43`). Lấy cờ từ snapshot WS Quiz đã có, không thêm request mới.
- Overlay: nhánh cinema dời `<TikTokHudSimulator>` ra ngoài `snapshot ? …`. Giữ chỗ cũ của main khi cờ tắt, hoặc chứng minh không khác pixel (ảnh `?hud=1` so main, ≤ 1 px).
- Migration `0009_cinema` (chỉ thêm bảng): chạy trên BẢN SAO DB thật trong `E:/temp/quiz-c0568/`, mở được, Quiz đọc lịch sử/xếp hạng như trước. Không chạm DB thật.

## 4. Khi cờ BẬT — chạy như nhánh cinema
- Đổi QUIZ ↔ CINEMA trên dashboard, overlay Cinema 50 ghế, tim xếp ghế đúng như `f8e7cf35`. Spec cinema hiện có (`cinema-overlay`, `cinema-crowd-variants`, `dashboard.test.ts` phần Cinema) chạy với cờ bật (đặt trong `playwright.config.ts` cho project/spec Cinema, hoặc server E2E riêng); spec Quiz chạy với cờ tắt.

## 5. Test mới bắt buộc (ca biên)
- Unit/route: cờ tắt → `/api/cinema/state` 404, đổi mode 404, snapshot `appMode QUIZ`, DB có mode CINEMA cũ vẫn ra QUIZ; cờ bật → như test cũ.
- E2E cờ tắt: mở overlay + dashboard 10 s, `page.on('request')` không có request nào tới `/api/cinema/`; không thấy nút "Cinema"/ModeSwitch.
- E2E cờ bật: đổi sang CINEMA rồi về QUIZ, Quiz chạy 1 vòng mock bình thường sau đó.

## 6. Kiểm chứng
- `corepack pnpm typecheck`; full vitest unit + integration (`--maxWorkers=2`).
- Playwright full 2 LƯỢT, `QUIZ_PERSIST_MODE` mặc định (sync). Đã biết nhạy máy: C-0290 (`theme-dashboard.spec.ts:245`, máy treo tải file) và `c0194-geometry.spec.ts:8` (`ERR_ABORTED`): trượt thì chạy riêng 2 lần, ghi lại, không sửa test, không nới timeout. Trượt khác → soi và sửa.
- Build: `py tools/web_build.py ensure`, `py tools/server_build.py ensure`; chạy thử bundle `apps/server/dist/main.js` (không tsx) 2 lần: cờ tắt (Quiz mock 1 vòng, 200 người) và cờ bật (`/api/cinema/state` 200, cinema-core có trong bundle).
- Quiz không đổi hành vi: so 1 vòng mock 200 người giữa main và nhánh (số answers, điểm top 10, câu MC tự động giống nhau).

## 7. Quy tắc
- Không commit ảnh, video, file trong `assets-local/`; không sửa golden ngoài git. Ảnh chụp kiểm tra để ở `E:/temp/quiz-c0568/`.
- Thư mục tạm đặt ở ổ E; xong thì dọn, tắt mọi tiến trình/cổng bạn bật.
- Push nhánh. KHÔNG gộp vào main (coordinator xin người dùng duyệt, chỉ gộp lúc không live).
- ACK khi bắt đầu; report 1 lần khi xong: commit, kết quả từng mục 3–6 kèm số liệu, đường dẫn log.
