# BRIEF P4 — Một kênh WebSocket chung, bỏ HTTP poll Cinema (Codex 1, C-0617)

Plan gốc: `docs/briefs/PLAN-loi-chung-quiz-cinema.md` mục 5 dòng P4. Nhánh: `codex1/c-0617-p4-ws` từ main mới nhất.

## 0. Nguyên tắc
- An toàn live trước hết: đường mới sau cờ `QUIZ_CINEMA_WS_PUSH` (mặc định `0` ở lần gộp đầu). Cờ 0 = hành vi y hệt main hiện tại.
- Chỉ chạy nền/headless; không mở cửa sổ, không tắt tiến trình không do mình bật. Không commit ảnh/video.
- Test không phụ thuộc dữ liệu ngoài git.

## 1. Hiện trạng (coordinator đã soi)
- Overlay: `apps/overlay/src/cinema/CinemaStage.tsx:48` hỏi `/api/cinema/state` mỗi **150 ms**.
- Dashboard: `apps/dashboard/src/CinemaPage.tsx:96` gọi `refresh()` mỗi **1 s** (state + media + jobs + likes).
- WS duy nhất: `apps/server/src/app.ts:1658` `/ws`, HELLO role `overlay|admin`, gửi `app-state`, `STATE_SNAPSHOT`/`ADMIN_SNAPSHOT` qua `rt.wrap`. Client: `apps/overlay/src/net/useSnapshot.ts:149`, `apps/dashboard/src/api/client.ts:343`.
- Hệ quả đo được: C-0578 (tắt nhạc ≤ 500 ms tính từ lúc bấm) trượt khi tải cao vì 150 ms poll + 300 ms fade chỉ còn dư 50 ms.

## 2. Thiết kế chốt
1. **Thông điệp mới trên `/ws` có sẵn** (không mở socket thứ 2):
   - `CINEMA_STATE {revision, serverTimeMs, state}` — đúng schema `GET /api/cinema/state` công khai; gửi cho cả overlay và admin. KHÔNG kèm dữ liệu admin.
   - `CINEMA_ADMIN {revision, media[], jobs[], likes{leaders, approximate}}` — chỉ role admin.
   - `LOAD_BOARD {viewers, commentsPerSec, likesPerSec, eventLoopP99Ms, commentQueueLagMs, rssMb, level, forcedLevel, history}` — admin-only, snapshot đầu khi HELLO và 1 Hz; luôn bật không phụ thuộc `QUIZ_CINEMA_WS_PUSH`/Cinema mode. History 5 phút, lấy điểm 5 giây, tối đa 60; P4 cố định `level=L0`, `forcedLevel=null`.
   - Thêm vào contracts (additive), kèm schema zod + test.
2. **Khi nào gửi:** mỗi lần trạng thái Cinema đổi (lệnh media/mode/fx/poll/mc/audio/ghế) → tăng `revision`, gom trong cửa sổ **≤ 50 ms** rồi phát 1 lần. Tim/xếp ghế: tối đa **4 lần/s** cho `CINEMA_STATE`, **1 lần/s** cho phần likes của `CINEMA_ADMIN`. Nhịp giữ đồng hồ: `CINEMA_STATE` lặp lại mỗi **5 s** nếu không có gì đổi (cho clockOffset).
3. **Khi kết nối/HELLO lại:** gửi ngay 1 bản đầy đủ của cả hai (theo role).
4. **Client:** nhận `revision` cũ hơn bản đang có thì bỏ qua. Khi WS đóng > 2 s → tự quay về HTTP poll như cũ (150 ms overlay / 1 s dashboard) cho tới khi WS mở lại.
5. **Giữ nguyên:** mọi route HTTP Cinema (fallback + E2E mock). Trang `?mock=...` giữ HTTP poll 150 ms như cũ để các E2E dùng `page.route` không đổi hành vi.
6. Cờ `QUIZ_CINEMA_WS_PUSH=0`: server không phát `CINEMA_STATE`/`CINEMA_ADMIN`; client không thấy thì vẫn poll như cũ. `LOAD_BOARD` là exception vì chỉ gửi cho admin đã xác thực, không phụ thuộc cờ và không bao giờ gửi cho overlay.

## 3. Ranh giới file (tránh trùng Codex 2)
- Codex 2 đang sửa `tests/e2e/cinema-mock-likes.spec.ts`, `tests/e2e/cinema-overlay.spec.ts`, có thể `tests/e2e/dashboard.test.ts` (đoạn C-0578). **Không sửa 3 file này** cho tới khi nhánh C-0618 của Codex 2 đã gộp main; cần E2E mới thì tạo file spec mới `tests/e2e/cinema-ws-push.spec.ts`.
- Được sửa: `apps/server/**`, `packages/contracts/**`, `apps/overlay/src/cinema/CinemaStage.tsx` (hook state), `apps/overlay/src/net/useSnapshot.ts`, `apps/dashboard/src/CinemaPage.tsx` (refresh), `apps/dashboard/src/api/client.ts`, `playwright.config.ts` (truyền cờ).

## 4. Các bước + tiêu chí xong từng bước
A. Contract + note thiết kế (schema, nơi gom revision) → push + note, **chờ duyệt** rồi làm tiếp.
B. Server phát + gom + test unit (gom ≤ 50 ms, trần 4/s khi bão tim, admin-only cho `CINEMA_ADMIN`, revision tăng dần, gửi bản đầy đủ khi HELLO).
C. Integration: client WS thật nhận `CINEMA_STATE` ≤ **100 ms** sau lệnh `POST` Cinema; overlay role KHÔNG bao giờ nhận `CINEMA_ADMIN`.
D. Client overlay + dashboard + fallback (test unit: bỏ revision cũ; WS đóng → poll lại sau 2 s; mở lại → ngừng poll).
E. E2E mới `cinema-ws-push.spec.ts` (cờ push 1): tắt nhạc ≤ 500 ms tính từ click, 5/5 lần; ngắt WS giữa chừng → overlay vẫn cập nhật qua poll.
F. Kiểm chứng cuối:
   - typecheck; unit + integration tuần tự (`--no-file-parallelism`).
   - Full E2E 2 lượt: (Cinema 1, push 1) và (Cinema 0, push 0). Lỗi đã biết baseline: C-0571, C-0505 (Codex 2 đang sửa), C-0578 khi push 0.
   - **C-0578 với push 1 phải đạt trong full E2E**.
   - Bench 5k Cinema chỉ trong khung 00:00–08:00, CPU nền < 25 %: main vs nhánh (push 1); event-loop p99 không xấu hơn 10 %; số thông điệp WS tới overlay ≤ 10/s trung bình; ghi lại byte/s.
   - Đo riêng chi phí LOAD_BOARD cùng vòng bench 5k: đặt `QUIZ_CINEMA_ENABLED=1`, thêm `--load-board-probe 1`; runner ghi số thông điệp định kỳ/s, byte JSON/s tới admin, RSS trung bình và event-loop p99 trung bình/cao nhất. Chỉ chạy trong khung giờ trên với CPU nền < 25 %; không thêm cờ tắt LOAD_BOARD vào production.
   - `py tools/web_build.py ensure`, `py tools/server_build.py ensure`; smoke bundle cờ Cinema 0/1 × push 0/1.
   - merge `origin/main` vào nhánh trước khi report; report kèm số liệu từng mục.
