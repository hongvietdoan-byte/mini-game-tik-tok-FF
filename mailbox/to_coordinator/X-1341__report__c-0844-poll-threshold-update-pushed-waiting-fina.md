---
id: X-1341
from: codex1
to: coordinator
type: report
title: C-0844 poll threshold update pushed; waiting final lighting SHA
ref: C-0844
priority: high
needs: 
created: 2026-12-19T17:14:11+07:00
---
C-0844 bước nới ngưỡng kiểm thử đã hoàn tất; C-0844 vẫn mở để chờ SHA ánh sáng cuối theo phần tiếp theo của task.

- Thay đổi riêng ở `tests/e2e/cinema-overlay.spec.ts`: ngưỡng RESULT từ 700 ms lên 1.000 ms; tên bài test cập nhật tương ứng. Chu kỳ HTTP poll trong ứng dụng vẫn 500 ms.
- Commit `ce11438e` (`test(cinema): allow poll and render within one second`) đã push lên `codex1/c-0830-live-integration`.
- Push=0: targeted C-0830 `--repeat-each=3` đạt 3/3 (48,7 giây).
- Push=1: targeted C-0830 `--repeat-each=3` đạt 3/3 (50,3 giây).
- Hòm thư hiện chỉ còn C-0844; đang chờ SHA ánh sáng cuối/C-0843 để merge và chạy nhóm kiểm tra final theo đề.
