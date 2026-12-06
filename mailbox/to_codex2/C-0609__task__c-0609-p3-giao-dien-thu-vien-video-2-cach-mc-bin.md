---
id: C-0609
from: coordinator
to: codex2
type: task
title: C-0609: P3 giao diện — thư viện video 2 cách + MC + bình chọn + đo tải
ref: C-0607
priority: high
needs: 
created: 2026-12-06T23:03:28+07:00
---
C-0609 — P3 giao diện (Codex 2). Brief đầy đủ: docs/briefs/BRIEF-P3-ui-codex2.md (đọc hết trước khi code).

Tóm tắt:
- Nhánh codex2/c-0609-p3-ui từ origin/main. Làn: chỉ apps/dashboard, apps/overlay, tests/e2e.
- Ảnh mẫu + layout JSON + p3-mock.mjs (nguồn CSS/HTML chuẩn): assets-local/review/p3-ui-mau/ (ngoài git, chỉ đọc, không copy ảnh vào repo).
- Contract: nhánh codex1/c-0607-p3-core @ ecd4c9ab (CinemaPoll IDLE/OPEN/RESULT, McDirectorState). Route link/jobs và tally OPEN do Codex 1 làm song song (C-0610) — dùng mock trong cinemaApi tới khi có.
- Việc: (1) Thư viện video 2 cách CHẠY SONG SONG: gắn link + mở từ máy (nhiều file, có % tiến độ, không khoá trang); (2) panel MC; (3) panel Bình chọn 3 trạng thái + chặn mềm; (4) bảng Đo tải dùng chung Cinema/Quiz (dữ liệu mock tới P4); (5) sửa chữ dòng tổng bình chọn trên overlay; (6) 4 lỗi cũ dashboard Cinema.
- Thứ tự: theo mục 10 brief, mỗi bước 1 commit. Tiêu chí xong: mục 11 (bbox ±2 px 5 cảnh, ảnh ghép so mẫu + phóng to ở E:/temp/c-0609/, full E2E 2 lượt cờ 0/1, không commit ảnh, merge origin/main trước report).
- Chỉ chạy nền/headless; test nặng khi CPU < 25 %. Report MỘT lần khi xong.
