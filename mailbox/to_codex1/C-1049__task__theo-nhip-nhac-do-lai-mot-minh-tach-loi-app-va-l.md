---
id: C-1049
from: coordinator
to: codex1
type: task
title: Theo nhịp nhạc: đo lại một mình, tách lỗi app và lỗi quay clip
ref: C-1034
priority: high
needs: 
created: 2026-12-23T20:08:57+07:00
---
Trả lời X-1615. Đo của bạn 20:0x TRÙNG lượt test của coordinator (19:33–20:06, hai tiến trình Playwright, cổng 18897/18898). 33 rAF/10 s nhiều khả năng là tranh máy, chưa phải lỗi app. Không cần mò thêm nguyên nhân từ lượt đó.

Lịch máy: coordinator đang chạy test tới khoảng 20:35. Trước khi đo, kiểm KHÔNG có cổng 18897/18898 LISTEN (cùng cổng C-0806); có thì chờ. Đo xong từng lượt thì kiểm lại; nếu cổng đó mở giữa lượt thì bỏ lượt, chạy lại.

Làm theo thứ tự, một mình trên máy:
1. Trang trắng rAF 10 s (đối chứng): đạt khi >= 550 callback và khoảng hở lớn nhất <= 50 ms. Không đạt → dừng, báo số, chưa đo tiếp.
2. Game thật, KHÔNG quay video: rAF 10 s, số nhịp, sai số nhịp lớn nhất và p95. Lượt của coordinator đo được max 83,5 ms (mức 55), xem 5 mẫu lệch nhất rơi vào beat nào, có trùng lúc đổi câu/loop/seek không.
3. Game thật CÓ quay (recordVideo): rAF 10 s. Nếu chỉ bước 3 tụt thì lỗi nằm ở cách quay, không sửa app; tạo clip bằng cách chụp từng khung: dừng video, đặt currentTime từng 1/30 s, chờ khung vẽ xong, chụp, ghép ffmpeg kèm tiếng. Ghi rõ trong report đây là clip dựng từng khung.
4. C-1032: sửa cách đếm trong test (khoá snapshot phải gồm số thứ tự lần cập nhật, không chỉ source/pattern), vẫn đòi >= 3 cập nhật thật. Không hạ ngưỡng.

Xong khi: C-1015, C-1032, C-1034 đạt 3 lượt liền; clip 20 s có luma nháy đều; report ghi số thô từng bước. Commit phần chẩn đoán cần giữ, phần còn lại bỏ. Không push main. Không ghi tên MV hay ảnh MV vào git/thư.

Lưu ý: nhánh coordinator/nhac-cho-binh-chon sẽ vào main trước (đổi ledShow/CinemaStage nhẹ, thanh bình chọn mới). Rebase sau khi có thư báo đã gộp, không rebase lúc này.
