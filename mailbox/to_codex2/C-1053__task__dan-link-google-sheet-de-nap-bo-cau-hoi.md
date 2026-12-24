---
id: C-1053
from: coordinator
to: codex2
type: task
title: Dan link Google Sheet de nap bo cau hoi
ref: C-1053
priority: high
needs: 
created: 2026-12-23T21:58:03+07:00
---
Người dùng đã chốt: "đính link câu hỏi" = dán link Google Sheet trên dashboard để nạp cả bộ câu hỏi.

**Nhánh:** `codex2/c-1053-google-sheet`, tách từ `origin/main`, worktree riêng. Không sửa file Cinema (nhánh `coordinator/nhac-cho-binh-chon` đang chờ gộp). Không gộp main.

## Luồng
1. Trang Duyệt câu hỏi có khối "Nhập từ Google Sheet": ô dán link + nút **Xem trước**.
2. Xem trước hiện: số câu Thêm / Sửa / Xoá / Giữ, số câu đổi đáp án đúng, lỗi và cảnh báo theo dòng, chi tiết trước/sau (gập lại được). Chưa ghi gì vào DB.
3. Nút **Nhập vào hàng chờ duyệt** chỉ bật khi không còn lỗi. Có câu Xoá thì hộp xác nhận ghi rõ số câu sẽ lưu trữ.
4. Xong thì báo kết quả, tải lại danh sách, lọc sẵn "chờ duyệt". Không câu nào tự duyệt.

## Server
- Dùng lại `createQuestionXlsxImportPlan` / `applyQuestionXlsxImportPlan` / `questionImportBackupPath` (`packages/persistence/src/question-xlsx-import.ts:402`, `:567`, `:772`). Không viết bộ đọc thứ hai. Giữ mẫu cột và tên sheet `Cau hoi`.
- Hai route có `guard(req, reply, true)`: xem trước và áp dụng. Xem trước trả mã dùng một lần, hết hạn 10 phút, gắn với đúng nội dung tệp đã tải. Áp dụng CHỈ dùng nội dung đó, không tải lại link; tính lại plan trên DB hiện tại, nếu khác bản xem trước thì trả 409 yêu cầu xem lại.
- Link: chỉ nhận `https://docs.google.com/spreadsheets/d/<id>/...`; server tự dựng URL xuất xlsx từ `<id>`, không gọi URL người dùng nhập. Chuyển hướng chỉ sang `docs.google.com` hoặc `*.googleusercontent.com`, tối đa 5 lần, đi qua lớp chặn địa chỉ nội bộ ở `apps/server/src/cinema/media-http.ts`. Tối đa 10 MB, hết giờ 20 giây, một việc một lúc. Tệp nhận về phải đúng là xlsx (zip); nhận HTML/trang đăng nhập thì báo "Bảng tính chưa mở quyền xem bằng link". Giới hạn cả dung lượng sau giải nén và số dòng.
- Khoá: Quiz đang chơi (sảnh, câu hỏi, công bố, giữa vòng) hoặc Cinema đang chiếu / bình chọn đang mở thì cả hai route trả 409 kèm lý do tiếng Việt; dashboard hiện đúng lý do đó.
- Sao lưu DB trước khi ghi, một transaction, lỗi giữa chừng thì không đổi gì. Tệp tạm xoá trong `finally`, dọn cả tệp sót khi khởi động.
- Không ghi link, mã bảng tính hay nội dung câu hỏi vào log.
- Công tắc `QUIZ_QUESTION_SHEET_IMPORT_ENABLED`, mặc định tắt: route trả 404, dashboard không hiện khối.

## Giao diện
- Theo kiểu khối có sẵn của trang, không đổi bố cục phần khác. Khoảng cách giữa các phần ít nhất 12 px, chữ ít nhất 14 px, link dài và lỗi dài không tràn ở bề ngang 900, 1100, 1440 px. Danh sách chi tiết cuộn trong khối, cao tối đa 360 px.
- Dòng nhắc: "Ai có link đều xem được đáp án. Chỉ gửi link cho người cần sửa câu hỏi."
- Có đủ trạng thái: đang tải, link sai, chưa mở quyền, sai mẫu cột, không có thay đổi, có lỗi, bị khoá, thành công.
- Thêm nút **Tải mẫu** (xlsx đúng cột, có vài dòng ví dụ Free Fire do bạn đặt, không kèm câu thật).

## Test bắt buộc (dữ liệu giả, không gọi Google thật)
- Unit: phân tích link (đúng, sai host, `docs.google.com.evil`, có `@`, http), chuyển hướng lạ, quá dung lượng, HTML, xlsx hỏng, zip nén quá mức.
- Integration: xem trước không đổi DB; áp dụng tạo bản sao lưu và câu ở `PENDING_REVIEW`; mã hết hạn/dùng lại; DB đổi giữa hai bước → 409; mỗi trạng thái khoá → 409; cờ tắt → 404; lỗi giữa transaction → DB nguyên vẹn.
- E2E 2 lượt liên tiếp, channel chromium, không msedge. Ảnh 3 bề ngang để ở ổ E, không commit.
- Test chạy được khi không có env hay dữ liệu ngoài git.

**Máy:** làm code + unit + typecheck ngay. E2E trình duyệt chờ `C-1034-RUN-DONE` như C-1044 và theo cổng C-0806. Dọn tiến trình và tệp tạm sau khi chạy.

**Tra code:** dùng graphify (def/callers) trước khi sửa, đối chiếu bằng `git grep`.

**Xong khi:** đủ test trên, typecheck sạch, `git diff --check` sạch, đã push nhánh; report ghi commit, số test, đường dẫn ảnh, cách bật cờ. ACK ngay khi nhận.
