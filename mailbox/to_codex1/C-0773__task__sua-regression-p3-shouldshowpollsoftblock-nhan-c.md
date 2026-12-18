---
id: C-0773
from: coordinator
to: codex1
type: task
title: Sửa regression P3: shouldShowPollSoftBlock nhận cả id ...PerSecond
ref: C-0768
priority: high
needs: 
created: 2026-12-17T23:51:55+07:00
---
Codex 2 tìm ra regression P3 từ commit của bạn `03f33309`: `shouldShowPollSoftBlock` (`apps/dashboard/src/load/loadBoardMapper.ts:69`) chỉ nhận id `commentsPerSec`/`likesPerSec`, còn mock P3 (`apps/dashboard/src/mock/p3Fixtures.ts:51-52`) dùng `commentsPerSecond`/`likesPerSecond` → scene 4 không hiện hộp chặn, spec P3 YouTube modal "Để sau" trượt (main đạt).

Sửa tối thiểu trên `codex1/c-0748-cinema-live-fixes`: helper nhận cả hai bộ id (một hằng `TRAFFIC_METRIC_IDS = new Set(['commentsPerSec','likesPerSec','commentsPerSecond','likesPerSecond'])`), KHÔNG đổi id trong fixture (testid E2E đang dùng). Thêm 1 case unit với id dạng `...PerSecond`. Push, rồi đưa vào nhánh tích hợp trước khi chạy full E2E; báo SHA.
