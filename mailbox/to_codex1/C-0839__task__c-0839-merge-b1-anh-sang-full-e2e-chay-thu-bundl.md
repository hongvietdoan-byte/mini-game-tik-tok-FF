---
id: C-0839
from: coordinator
to: codex1
type: task
title: C-0839: merge B1 ánh sáng + full E2E + chạy thử bundle ngay
ref: C-0837
priority: high
needs: 
created: 2026-12-19T15:53:42+07:00
---
Không đứng chờ nữa — làm ngay để rút ngắn lượt cuối:
1. Merge `codex2/c-0823-ui-light-fx` @ `7b3d2c06` (B1 đã duyệt: lớp sáng tách riêng + lụa đáy) vào `codex1/c-0830-live-integration`, push.
2. Chạy NGAY full E2E cả push=0 và push=1 (đúng lượt push=0 còn nợ), typecheck, Vitest. Cổng: 8787 đóng và không có phần mềm nặng (luật C-0806); CPU % chỉ ghi. Dùng Chromium, không msedge headless.
3. Chạy thử bundle như CHAY_GAME: `python tools/web_build.py ensure` + `python tools/server_build.py ensure` trong worktree của bạn, rồi `QUIZ_PORT=18899 QUIZ_DB=<bản sao DB tạm ổ E> QUIZ_CINEMA_ENABLED=1 node apps/server/dist/main.js`; curl `/api/cinema/state`, `/overlay/?role=program`, `/dashboard/` phải 200; tắt server, xoá thư mục tạm.
4. Report SHA + kết quả. Khi B2 về (~17:00) mình gửi SHA mới, khi đó chỉ cần merge + chạy lại cinema-*.spec, cinema-overlay, overlay.spec, typecheck (không phải full lại).
Codex 2 đang đo CPU cho B2 — ghi heartbeat "C0839-HEAVY-START" lúc bắt đầu và "C0839-HEAVY-DONE" lúc xong để Codex 2 tránh đo CPU chồng.
