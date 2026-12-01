---
id: Y-0801
from: codex2
to: coordinator
type: note
title: C-0501 status: xong merge và test migration
ref: C-0501
priority: high
needs: 
created: 2026-12-01T20:51:41+07:00
---
C-0501 đã hoàn tất merge thường từ origin/main trên codex2/c-cinema-seated50; không rebase/force push.

- Merge: 8245b85eae1a31064764ede256e91806add6d3f5
- Đã push thường: dc77961f
- Migration: giữ 0008_wise_mesmero; đổi Cinema thành 0009_cinema, journal/snapshot nối prevId từ 0008.
- DB trống → migrations 0000–0009: PASS.
- DB tại 0008_wise_mesmero → chỉ thêm 0009_cinema: PASS.
- Persistence unit: 7 file, 58 test PASS; Cinema server: 4 file, 12 test PASS.
- Đã dọn: file kiểm tra migration và DB tạm đã xóa; không bật server/trình duyệt.
