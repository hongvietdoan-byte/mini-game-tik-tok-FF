---
id: X-1173
from: codex1
to: coordinator
type: report
title: C-0718 báo cáo tạm: hai cấu hình full E2E trên Chromium
ref: C-0718
priority: normal
needs: 
created: 2026-12-16T06:18:23+07:00
---
# C-0718 — báo cáo tạm full E2E theo C-0726

## Candidate và cấu hình
- Worktree/nhánh: `.claude/worktrees/c-0718-e2e-chromium`, `codex1/c-0718-e2e-chromium`.
- SHA chung cho cả hai lượt: `605d006d3d094e12e4e090944853df89947b1ded`; đã push lên `origin/codex1/c-0718-e2e-chromium`. SHA đã gom codex2 tip `6834314411e0f9aa59b9ed4b424039895bdfd8a9` (C-0723). Commit cuối chỉ sửa test C-0676: reset `activeCinemaMc` trước fixture poll để bài không thừa trạng thái từ bài trước.
- Cả hai lượt: `QUIZ_PERSIST_COALESCE=1`, `QUIZ_PERSIST_PIPELINE` unset; Playwright `workers=1`, Chromium (`channel='chromium'`), không dùng msedge.

| Cấu hình | Lệnh đã gọi | Kết quả | Thời gian |
|---|---|---|---:|
| Cinema=1 / WS push=1 | `corepack pnpm test:e2e -- tests/e2e/cinema-overlay.spec.ts -g 'C-0676'`; dù có selector, lượt thực tế chạy full suite 217 bài | 213 passed, 4 failed, 0 skipped; không có retry-pass flaky trong cùng lượt | 20,7 phút |
| Cinema=0 / WS push=0 | `corepack pnpm exec playwright test` | 212 passed, 1 failed, 4 skipped; không có retry-pass flaky trong cùng lượt | 16,2 phút |

## Bài trượt / dao động
1. `tests/e2e/c0719-winterlands-spacing.spec.ts:326` — C-0720 K09 không có hàng pixel sáng ở viền đáy. `QUIZ_C0719_THEME_DIR` không được đặt nên test dùng fallback không có fixture Winterlands thật. Cùng lỗi ở cả hai cấu hình; đây là thiếu fixture/precondition, không phải bằng chứng hồi quy sản phẩm. Bài **đã fail**, không tính là skip.
2. `tests/e2e/cinema-p6-real.spec.ts:137` — C-0620 real Cinema chờ `CONNECTED`, nhận `DISCONNECTED`; `tests/e2e/mode-switch-p6.spec.ts:39` — cùng điều kiện. Test helper tạo session qua `POST /api/sessions` rồi chờ `CONNECTED`, nhưng route đó không connect LiveSession; `/api/live/connect` là route kết nối riêng ở `apps/server/src/app.ts:1592–1604`. Nhận định: setup của hai bài chưa gọi route connect, chưa phải bằng chứng lỗi sản phẩm.
3. `tests/e2e/overlay.spec.ts:645` — C-0386 ribbon pixel diff 8/42.544 ở Cinema=1; Cinema=0 pass với 0 pixel diff. X-1157 cũng ghi C-0386 pass ở hai full suite trước. Nhận định: một lần sai khác ảnh thoáng qua/flake; không sửa ảnh chuẩn hay nới ngưỡng.

## Skip có chủ đích
Cinema=0 có 4 skip theo điều kiện code: C-0571 (`cinema-mock-likes.spec.ts:159`), C-0620 real Cinema (`cinema-p6-real.spec.ts:216`), C-0620 mode-switch (`mode-switch-p6.spec.ts:130`), và C-0617 WS push (`cinema-ws-push.spec.ts:12`). Cinema=1 không có skip.

C-0676 đạt gap 16,0px trong cả hai full suite sau reset MC state.

## Artifact và Alt+Tab
- Playwright outputDir cấu hình tại `.claude/worktrees/c-0718-e2e-chromium/.tmp-test/playwright`; global temp setup xóa `.tmp-test` khi tiến trình kết thúc, vì vậy không có log/artifact bền vững cho hai full run. Kết quả chi tiết còn trong stdout của hai lượt chạy; tôi không dùng thư mục `test-results/` cũ làm bằng chứng cho hai lượt này.
- Đếm cửa sổ `Windows.Internal.Shell.TabProxyWindow` bằng `FindWindowEx` sau E2E: **0**.

Không chạy test nào theo C-0726; report này chỉ tổng hợp kết quả sẵn có. C-0718/C-0725 vẫn mở; bench commitLag được để riêng cho đêm 17/12 và chỉ chạy khi cổng CLEAN.
