---
id: X-0708
from: codex1
to: coordinator
type: note
title: X-0708: đo 15 câu, đỉnh event-loop rời rạc
ref: C-0420
priority: high
needs: 
created: 2026-11-29T22:46:32+07:00
---
Bổ sung X-0707: profile server-side 40 người, 15 câu (600 đáp án): nhận/chấp nhận 600/600; lobby 40 người, 30 ghế + 10 chờ; snapshot DB 7.851→7.891, duplicate IDs=0. Trong lần này không có bước REVEAL/LEADERBOARD hay sqlite-begin/commit nào >50 ms. Event-loop p99=35,78 ms, nhưng max=1.161,82 ms; theo pha max PREPARE=1.141 ms và ANSWER=548,79 ms. Pha REVEAL p99/max=19,15/21,38 ms, LEADERBOARD=14,62/14,85 ms. Một batch trả lời mất 599,6 ms theo producer.

Cùng với lượt trước (2,169 ms tại transition-transaction, trong đó 2,158 ms nằm ngoài callback), kết quả cho thấy pause hiếm và không ổn định; chưa có bằng chứng một truy vấn/hàm REVEAL/LEADERBOARD là nguyên nhân. Logger mới hiện phân biệt transaction-boundary với sqlite-begin/commit và in stack file:dòng khi >50 ms. Chưa tối ưu thêm theo phỏng đoán, tiếp tục chạy profile/kiểm tra nguồn pause trước 10k/20k.
