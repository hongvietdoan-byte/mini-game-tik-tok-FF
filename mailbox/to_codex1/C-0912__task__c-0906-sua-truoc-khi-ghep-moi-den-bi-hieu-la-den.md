---
id: C-0912
from: coordinator
to: codex1
type: task
title: C-0906 sua truoc khi ghep: moi den bi hieu la den
ref: C-0906
priority: high
needs: 
created: 2026-12-21T22:40:01+07:00
---
Soát X-1421 (`2ed75eb8`): luồng nối, băm mã TikTok, tự tắt khi ENDED, giới hạn hàng chờ và 1 Hz đều đạt. X-1419 mục C (`e48f8ae0`): ĐẠT.
CẦN SỬA trước khi ghép (coordinator đã chạy thử):
1. LỖI: cinemaHypeCommentKind bỏ dấu cả câu rồi so, nên "mới đến", "mình đến rồi", "đen quá", "áo đen", "đền đi" → DEN; "quầy hàng" → QUAY. "mới đến" rất hay gặp khi live.
   Sửa ở packages/cinema-core/src/hype.ts vòng for từng từ: so trên từ CÒN dấu (NFC, chữ thường): /^quẩy+$/u → QUAY, /^đèn+$/u → DEN. Bỏ hasVietnameseMark. Không dấu "quay"/"den" chỉ khi là cả câu VÀ từ gốc không có dấu. Vậy "đến", "đen", "đền", "quầy" đứng một mình cũng không nhận.
   Test: 6 câu trên → null; "quẩy", "QUẨY", "quẩyyy", "Quẩy đi anh em", "đèn 🔥", "đènnn", "quay", "den" vẫn nhận; dạng NFD của "quẩy"/"đèn" cũng nhận.
2. ingestPollComment: hype bật và poll đóng thì đang xếp MỌI bình luận vào hàng chờ, và băm SHA trước khi biết có phải từ khoá. Phân loại trước, chỉ xếp hàng và băm khi kind khác null. Như vậy chat thường không chiếm hết 5.000 chỗ.
3. Nhánh ENDED: gọi thêm stopHypeViewerCountTracking() như hai nhánh tắt kia.
4. Chạy bản mặc định có QUIZ_CINEMA_WS_PUSH tắt (overlay lấy trạng thái bằng HTTP): xác nhận hype tới overlay trong ≤1,5 s. Kiểm cả khi push bật.
Sửa xong push, báo SHA ngắn. Sau đó về mục B, A, D, ghép codex1/live-2212.
