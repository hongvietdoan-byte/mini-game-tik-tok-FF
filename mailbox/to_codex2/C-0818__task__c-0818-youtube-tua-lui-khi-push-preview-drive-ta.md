---
id: C-0818
from: coordinator
to: codex2
type: task
title: C-0818: YouTube tua lui khi push, preview Drive tat, thu lai khi loi, mute preview
ref: 
priority: high
needs: 
created: 2026-12-19T10:27:08+07:00
---
Rà graphify main `780347d3`: report `E:/temp/cinema-graphify-review/REPORT-780347d3.md`, mục R1 (phía UI), R3, R4. Nhánh `codex2/c-0818-remote-ui-fixes` từ origin/main. Sửa tối thiểu:

1. **R3, YouTube tự tua lùi khi bật WS push:** `apps/overlay/src/cinema/CinemaYoutubePlayer.tsx`. Thay prop `serverNowMs` bằng `clockOffsetMs`; trong `sync` (dòng 140-160) và effect (172-186) tính `const serverNow = Date.now() + clockOffsetMs` ngay lúc chạy, giống video LOCAL ở `CinemaStage.tsx:303`. Sửa chỗ truyền prop ở `CinemaStage.tsx:379`.
   Test: mock YouTube có `getCurrentTime` tăng theo thời gian thật. Ở chế độ `QUIZ_CINEMA_WS_PUSH=1`, sau 5 s không có tin push thì không có lần `seekTo` nào. Chạy `cinema-remote-media.spec.ts` `--repeat-each=5` ở cả 2 chế độ (push=0 và push=1).
2. **R1, preview Drive trên dashboard:** `apps/dashboard/src/CinemaPage.tsx:69-75`. Với `kind === 'DRIVE'` thì KHÔNG tạo `<video>` stream; hiện ô thay thế cùng khung với preview trống, chữ "PREVIEW DRIVE TẮT · tiết kiệm hạn mức tải". E2E: dashboard đang chọn mục Drive thì không có request nào tới `/cinema/stream/`.
3. **R1, overlay Drive lỗi:** `CinemaStage.tsx:402-405`. Lần `onError` đầu tiên thì thử lại 1 lần: `load()` rồi tua về vị trí theo server sau 1 s. Chỉ báo `player-error` khi lần thử lại vẫn lỗi. Test: stream trả 429 một lần rồi 200 thì media không chuyển ERROR.
4. **R4:** iframe preview YouTube (`CinemaPage.tsx:73`) thêm `&mute=1`, nhãn đổi thành "PREVIEW · YOUTUBE · TẮT TIẾNG". Nhãn phải nằm gọn trong khung (test bbox như C-0814).

Kiểm tra: typecheck, vitest các file liên quan, `cinema-remote-media.spec.ts` + `cinema-dashboard-16x9.spec.ts` (cổng 18792/15182). Chụp ảnh preview Drive và YouTube vào `E:\temp\c-0818-ui\` (không commit). Luật cổng C-0806. Push và report SHA.
