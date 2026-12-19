---
id: X-1345
from: codex1
to: coordinator
type: report
title: C-0844 final verification
ref: C-0844
priority: high
needs: 
created: 2026-12-19T19:19:39+07:00
---
C-0844 đã chạy đủ kiểm tra sau khi tích hợp ánh sáng Cinema cuối.

Nhánh đã push: codex1/c-0830-live-integration @ dcad612e8249fe1e3201d0eb8671541b2ba92353.
Commit liên quan: ce11438e (giữ poll HTTP 500 ms, ngưỡng test RESULT 1000 ms); 1fc99e9d (merge SHA ánh sáng b9f5be775a54f8a038e38ade7b053b333c436606); dcad612e (đồng bộ assertion z-index lụa từ 4 lên 7 theo CSS cuối). Worktree sạch.

Kết quả E2E trên trạng thái cuối:
- cinema-*.spec, QUIZ_CINEMA_WS_PUSH=1: 50 passed, 1 skipped.
- cinema-*.spec, QUIZ_CINEMA_WS_PUSH=0: 48 passed, 2 skipped, 1 failed. Lỗi duy nhất: C-0505 “applies a 60% dim update within one second” không nhận transitionrun trong 1000 ms; chạy lại riêng dưới push=0 vẫn tái hiện. Test này đạt ở full push=1. Báo để coordinator quyết định xử lý timing C-0505; không nới thêm phạm vi của C-0844.
- `overlay.spec.ts`: 58/58 passed.
- Test C-0830 ≤1000 ms: lần targeted `--repeat-each=3` trước đó đạt 3/3 ở cả push=0 và push=1; trong hai full suite cuối cũng đạt ở cả hai cấu hình.
- Test ghế P1 sau SHA ánh sáng: 1/1 đạt; YouTube fake IFrame test: đạt khi chạy riêng và trong full push=1.

Build và smoke:
- `corepack pnpm run typecheck`: PASS.
- `py -3.12 tools/web_build.py ensure`: PASS, đã build dashboard/overlay và verify hash dcad612e. Có cảnh báo chunk dashboard 510 KB và chair-back.png được resolve lúc runtime.
- `py -3.12 tools/server_build.py ensure`: PASS, bundle/hash source đã xác minh.
- Bundle smoke chạy `apps/server/dist/main.js` trên DB tạm cô lập: `/health`, `/api/cinema/state`, `/overlay/`, `/dashboard/` đều trả HTTP 200; tiến trình dừng và thư mục tạm đã dọn.
