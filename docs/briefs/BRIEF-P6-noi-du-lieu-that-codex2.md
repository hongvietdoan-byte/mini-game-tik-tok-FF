# BRIEF P6 — Nối UI vào dữ liệu thật + E2E Cinema trọn vòng (Codex 2, C-0620)

Plan: `docs/briefs/PLAN-loi-chung-quiz-cinema.md` mục 5 dòng P6. Hạn: **gộp main 10/12** (người dùng cần bản nghiệm thu trước 12/12).
Bắt đầu **sau khi gửi report C-0618**. Nhánh `codex2/c-0620-p6` từ origin/main mới nhất.

## 0. Nguyên tắc
- Chỉ chạy nền/headless, không mở cửa sổ, không tắt tiến trình không do mình bật. Không commit ảnh/video. Test không phụ thuộc dữ liệu ngoài git (video test sinh bằng ffmpeg vào thư mục tạm E:, như các spec Cinema hiện có).
- Giữ bố cục/màu đã duyệt ở P3 (`assets-local/review/p3-ui-mau/`, test `cinema-p3-dashboard.spec.ts` phải vẫn đạt, lệch ≤ 2 px).

## 1. Hiện trạng (coordinator đã soi)
- Các panel đã gọi API thật: thư viện (`importMedia/addLink/cancelJob/retryJob`), MC (`setMcVisibility`), bình chọn (`openPoll/displayPoll/closePoll`).
- Còn dùng **kiểu của mock**: `P3McDirector`, `P3Poll`, `P3PollDisplay`, `P3CinemaJobView` import từ `apps/dashboard/src/mock/p3Fixtures.ts` trong `CinemaPage.tsx`, `CinemaMcPanel.tsx`, `CinemaPollPanel.tsx`, `CinemaLibraryPanel.tsx`.
- Bảng đo tải: `apps/dashboard/src/load/useLoadBoard.ts` đọc `snapshot.loadBoard ?? snapshot.systemLoad` — **server chưa gửi** nên chạy thật bảng trống. Codex 1 đang thêm dữ liệu này trong P4 (thông điệp admin, 1 lần/s, schema trong contracts).
- E2E Cinema hiện chủ yếu `page.route` giả API; chưa có lượt nào chạy trọn vòng trên server thật.

## 2. Việc cần làm
A. **Đổi sang kiểu contract**: dùng `McDirectorState`, `CinemaPoll`, `CinemaPollDisplay`, `CinemaMediaJob` từ `@quiz/contracts`; `p3Fixtures.ts` chỉ còn tạo dữ liệu mock **theo** kiểu contract. typecheck sạch, không `as any`.
B. **Bảng đo tải thật**: khi contract load-board của Codex 1 đã push (sẽ báo qua hòm thư), map đúng các trường: người xem, bình luận/s, tim/s, event-loop p99 30 s, trễ hàng đợi ghi, RAM, bậc L0–L3, biểu đồ 5 phút, đèn xanh/vàng(70 % ngưỡng L1)/đỏ + câu gợi ý (plan mục 4b). Cả Quiz và Cinema. Chưa có contract thì làm C/D/E trước.
C. **E2E trọn vòng trên server thật** — file mới `tests/e2e/cinema-p6-real.spec.ts` (cờ Cinema 1, MOCK session, không `page.route` cho API Cinema):
   1. Thêm video bằng **mở từ máy** (upload file test) → thấy thanh % → vào thư viện, nhãn "Từ máy".
   2. Thêm video bằng **link**: dựng HTTP server cục bộ trong test phát file mp4 → job hiện % → vào thư viện nhãn "Link"; link hỏng (404) → FAILED + "Thử lại"; Huỷ giữa chừng → job biến mất, không để file rác.
   3. Chọn video → Phát → overlay ở trạng thái PLAYING (mở overlay trong cùng test).
   4. MC: gõ câu → hiện trên overlay; ẩn MC → overlay ẩn.
   5. Bình chọn: mở câu 3 lựa chọn → bơm bình luận MOCK (1, 2, 3, chữ khác) → dashboard + overlay hiện số phiếu và "Khác" đúng tuyệt đối ≤ 1 s; đóng → RESULT đúng; Clear → IDLE.
   6. Chạy cả vòng **2 lượt liên tiếp** trong cùng phiên (lượt 2 không còn dữ liệu lượt 1).
D. **Đổi Quiz ↔ Cinema giữa chừng** — `tests/e2e/mode-switch-p6.spec.ts`: Quiz đang LOBBY → sang Cinema → phát video → quay về Quiz → chơi 1 câu → sang Cinema lại: không mất kết nối live, không lỗi console, bình chọn/MC Cinema về trạng thái sạch; đang có vòng Quiz thì nút đổi bị khoá đúng lý do.
E. Lỗi UI tìm thấy khi chạy thật: sửa trong `apps/dashboard` / `apps/overlay`, mỗi lỗi 1 commit có mô tả.

## 3. Ranh giới file (Codex 1 đang làm P4)
- **Không sửa**: `apps/server/**`, `packages/**`, `apps/dashboard/src/api/client.ts`, `apps/overlay/src/net/useSnapshot.ts`, hook lấy state trong `apps/overlay/src/cinema/CinemaStage.tsx` (khoảng dòng 30–50) và hàm `refresh`/`useEffect` poll trong `CinemaPage.tsx` (khoảng dòng 70–100). Cần đổi ở đó → hỏi coordinator.
- Cần route/trường server mới → hỏi coordinator, không tự thêm.

## 4. Kiểm chứng trước khi report (tiêu chí xong)
- tsc; unit dashboard/overlay; `cinema-p3-dashboard.spec.ts` vẫn đạt (bbox ≤ 2 px).
- 2 spec mới chạy riêng 3/3 lần.
- Full E2E 2 lượt (Cinema 0 và 1) khi CPU nền < 25 %; liệt kê mọi bài trượt và phân loại.
- Ảnh đối chiếu (không commit) ở `E:/temp/c-0620/`: dashboard Cinema lúc job link đang tải, lúc bình chọn OPEN có số phiếu, overlay lúc RESULT; phóng to x2 kiểm chữ đè/cắt.
- merge origin/main (gồm P4 nếu đã gộp) vào nhánh rồi push; report kèm số liệu.
