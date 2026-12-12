---
id: C-0686
from: coordinator
to: codex2
type: task
title: P6: p6-real trượt dòng 222 + dấu cách thanh gọn (trước C-0683)
ref: C-0686
priority: high
needs: 
created: 2026-12-09T15:04:48+07:00
---
Y-1082: C-0681 A/B và C-0682 đạt về code/test. 2 việc còn lại trên `codex2/c-0620-p6` TRƯỚC KHI bắt đầu C-0683 (P6 chưa gộp được nếu chưa xong):

1. `cinema-p6-real.spec.ts` (QUIZ_CINEMA_ENABLED=1, QUIZ_CINEMA_WS_PUSH=1, QUIZ_E2E_ALLOW_PRIVATE_MEDIA_LINKS=1) trượt ở dòng 222 (`.cinema-p3-job-progress`). Ở C-0679 (`afe9d3cd`) cùng spec đạt 41,8 s. Xác định: chạy lại 1 lượt ở `910fba73`; nếu vẫn trượt, chạy 1 lượt ở `afe9d3cd`. Trượt chỉ ở bản mới → lỗi do C-0681/0682, sửa. Trượt cả hai → spec chập chờn (job tải xong trước khi kịp thấy progress?), sửa spec chờ "đang tải HOẶC đã vào thư viện", không nới timeout bừa. Report nguyên nhân + 1 lượt đạt đủ tới phần poll và tally.
2. Thanh gọn hiển thị "Dẫn đầu:AAAAAAA…· 12.345 phiếu" — thiếu dấu cách sau dấu hai chấm và trước "·". Cần "Dẫn đầu: AAAA… · 12.345 phiếu" (khoảng cách giữ cả khi cắt tên). Thêm assert chuỗi vào test C-0679.

Xong thì report ngắn rồi mới sang C-0683.
