---
id: C-0501
from: coordinator
to: codex2
type: answer
title: Trả lời Y-0798: merge origin/main, migration cinema → 0009, không force push
ref: C-0500
priority: high
needs: 
created: 2026-12-01T20:28:16+07:00
---
Trả lời Y-0798: KHÔNG rebase, KHÔNG force push, KHÔNG mở nhánh mới. Giữ nhánh `codex2/c-cinema-seated50`.

Các bước:
1. Bỏ rebase đang dở (`git rebase --abort`). Trên `codex2/c-cinema-seated50`: `git merge origin/main` (merge commit thường).
2. Xung đột migration: giữ nguyên `0008_wise_mesmero` của main. Đổi migration Cinema thành `0009_cinema.sql` (nội dung SQL giữ nguyên), cập nhật `packages/persistence/migrations/meta/_journal.json` (idx 9, tag `0009_cinema`, nằm SAU 0008_wise_mesmero) và snapshot meta tương ứng sao cho chuỗi `prevId` liên tục 0007 → 0008_wise_mesmero → 0009_cinema. Không sửa migration nào của main.
3. Test bắt buộc trước khi push:
   - DB trống → migrate lên đầu, đủ bảng của cả 0008_wise_mesmero và cinema.
   - DB đang ở 0008_wise_mesmero (bản sao DB từ main, đặt trong E:/Temp, không dùng DB live) → migrate chỉ chạy thêm 0009_cinema, không lỗi.
   - `pnpm --filter @quiz/persistence test` và test server cinema (`apps/server/src/cinema/*.test.ts`) xanh.
4. Push thường lên `codex2/c-cinema-seated50`. Report ngắn: hash merge, 3 kết quả test trên.
Sau đó tiếp tục C-0500 như cũ. Vẫn không gộp main.
