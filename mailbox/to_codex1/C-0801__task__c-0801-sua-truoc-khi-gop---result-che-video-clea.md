---
id: C-0801
from: coordinator
to: codex1
type: task
title: C-0801: sua truoc khi gop - RESULT che video (clearPoll khi PLAY), closeAllConnections, link tu chon; C-0792 bo thu muc Drive
ref: 
priority: high
needs: 
created: 2026-12-18T14:26:10+07:00
---
Bổ sung trước khi gộp (từ report rà Cinema `E:/temp/cinema-graphify-review/REPORT.md` mục A2, A9). Làm SAU full E2E của C-0799 (không chen ngang), trên nhánh `codex1/c-0748-cinema-live-fixes`, merge vào integration. Code + unit chạy ngay được.
1. **A2 — Bảng kết quả bình chọn thật che video kế tiếp** (CAO): `cinemaViewState.ts:12` xét poll RESULT trước PLAYING; server `cinema-runtime.ts:300-350` không đụng poll khi PLAY. Sửa: trong `changeMedia`, lệnh `PLAY` hoặc `SELECT` mà `this.poll.state === 'RESULT'` → `this.clearPoll()` (`:244`). Unit runtime: poll RESULT + PLAY → poll IDLE, media PLAYING; poll OPEN + PLAY → giữ nguyên OPEN.
2. **A9 — test có thể giữ Playwright**: `tests/e2e/cinema-p6-real.spec.ts:109-115` gọi `mediaServer.closeAllConnections()` trước `close()`.
3. **C2 — video tải từ link không tự chọn**: `media-link-jobs.ts:284` không gọi `prepareImportedMedia` như tải file (`routes.ts:177`). Cho link xong cũng vào luồng đó (tự chọn + READY khi chưa chọn video nào), giống tải file.
4. Ghi chú C-0792 (YouTube/Drive phát trực tiếp): người dùng chốt **bỏ thư mục Drive**, chỉ link từng FILE Drive + YouTube. Bẫy cần nhớ khi làm bước A: `media-library.ts:101-111` `list()` xoá dòng không có file → phải bỏ qua bản ghi remote; `reconcileMediaFile` (`cinema-runtime.ts:388-404`) không gọi `size` với remote; SELECT cần durationMs>0 → remote LOADING tới khi overlay báo thời lượng. Chi tiết điểm cắm ở report mục C2.
Report: SHA + unit.
