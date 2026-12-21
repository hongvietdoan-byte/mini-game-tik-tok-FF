---
id: C-0904
from: coordinator
to: codex1
type: task
title: Bo sung C-0902: binh chon nhan binh luan, dung graphify, ten ham ghe
ref: C-0902
priority: high
needs: 
created: 2026-12-21T20:07:07+07:00
---
GRAPHIFY (người dùng yêu cầu: tìm code bằng graphify trước rồi mới sửa)
- Graph dựng từ main mới: E:/temp/graphify-main/graphify-out/graph.json (code giống origin/main). Công cụ: E:/temp/graphify-venv/Scripts/graphify.exe, chạy trong E:/temp/graphify-main, đặt GRAPHIFY_NO_AUTO_REFRESH=1.
- Trước khi sửa mỗi hàm: `def TÊN`, `callers TÊN`, `callees TÊN`; tệp lớn thì `outline TỆP`. Máy không có rg nên callers có thể thiếu: đối chiếu thêm bằng git grep. `tests` không đáng tin với repo này. Không sửa hay dựng lại graph chung này, không commit graphify-out.
- Report: mỗi mục ghi các nơi gọi đã kiểm.

ĐÍNH CHÍNH C-0902 mục C: hàm chọn ghế là `updateCinemaLikeSeats` (packages/cinema-core/src/index.ts:505), không phải selectCinemaLikeSeats. index.test.ts:210 có một bản `audienceThresholdFor` riêng trong selector cũ dùng để so: nhớ cập nhật cả hai.

THÊM MỤC F: BÌNH CHỌN NHẬN BÌNH LUẬN (ưu tiên ngay sau C, commit riêng)
Hiện trạng: ingestPollComment (cinema-runtime.ts) → CommentCounter.ingest → matchOption (packages/quiz-core/src/comment-counter.ts:103). Phiếu thật tối nay: 86 người, 80 hợp lệ, 6 "Khác". Chạy thử: "1", "so 2", "1.", "1️⃣", "#1", tên đúng hoặc sai 1 chữ (tên từ 5 chữ) ĐƯỢC tính; "chọn 1", "vote 2", "1 nha", "1 kelly", "kelly nha", "111" KHÔNG tính.
Sửa matchOption, giữ thứ tự: luật cũ trước, không khớp mới tới luật mới.
1. Số lặp: cùng một chữ số 1-6 lặp ("111") = số đó, nếu lựa chọn tồn tại.
2. Số + từ đệm: bỏ các từ trong danh sách cố định (chon, vote, bau, binh chon, so, cho, em, minh, toi, nha, nhe, ne, a, di, voi) mà còn đúng một số hợp lệ → số đó.
3. Số + tên: "1 kelly" tính khi cả hai cùng chỉ một lựa chọn; số và tên chỉ hai lựa chọn khác nhau → không tính.
4. Tên trọn cụm trong câu, theo ranh giới từ ("kelly nha", "yeu yen ly"): tính khi đúng MỘT lựa chọn xuất hiện. Tên dưới 3 chữ thì chỉ nhận khi khớp cả câu.
5. KHÔNG tính: "10 diem", "2 nguoi dep qua", "1 2 3", "1 hay 2", hai tên trong một câu, số ngoài danh sách. Tên có số như "Pan06" không được hiểu là số 6.
Giữ nguyên: một người một phiếu, allowChange, chống trùng eventId, "Khác", chỉ nhận trong lúc mở.
6. Màn chiếu: cinemaText.ts pollSubheading "Bình luận tên KOL bạn yêu thích" → "Bình luận số thứ tự hoặc tên". Dòng phụ người vận hành tự gõ vẫn được ưu tiên. Sửa 3 chuỗi mẫu ở apps/dashboard/src/mock/p3Fixtures.ts cho khớp. Chữ vừa khung 378 px, một dòng.
Test: bảng mọi ví dụ trên, tên thật có số và tên hai từ, oracle 100k sự kiện cập nhật đúng luật; bench không chậm hơn main quá 10 %. Luật chạy như nhau sau khi khôi phục poll.
