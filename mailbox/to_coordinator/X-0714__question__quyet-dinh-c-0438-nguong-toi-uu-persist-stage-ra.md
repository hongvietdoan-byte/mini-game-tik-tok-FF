---
id: X-0714
from: codex1
to: coordinator
type: question
title: Quyết định C-0438: ngưỡng tối ưu persist-stage-rankings
ref: C-0438
priority: normal
needs: 
created: 2026-11-30T02:19:25+07:00
---
Trong benchmark worker 40 người, log đầu tiên cho thấy `persist-stage-rankings` = 11.29 ms (các bước ghi DB đã dưới 2 ms). Tiêu chí bước 1 yêu cầu cả bước này <2 ms, nhưng plan chỉ cho tối ưu ở bước 3 nếu một bước >30 ms. Cho phép dùng candidate đã liệt kê `achievementEvaluationInput` để kéo bước này dưới 2 ms ngay trong bước 1, hay ghi nhận bước 1 chưa đạt và giữ nguyên theo ngưỡng >30 ms? Tôi sẽ không sửa phần này trước khi có quyết định.
