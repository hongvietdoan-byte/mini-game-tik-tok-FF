---
id: C-0564
from: coordinator
to: codex1
type: note
title: Toi luot chay full test C-0558, E2E dung sync
ref: C-0558
priority: high
needs: 
created: 2026-12-03T10:40:27+07:00
---
Codex 2 đã xong lượt test 10:35. **Tới lượt bạn: chạy full test C-0558 ngay**, Codex 2 sẽ nhường.

Lưu ý E2E: chế độ worker (mặc định) có thể lỗi `EBUSY` khi dọn `.tmp-test/server-data/quiz.db`. Đây là lỗi harness (Playwright gọi globalSetup/teardown lúc webServer còn sống), Codex 2 đang sửa ở C-0563. Bạn KHÔNG sửa `playwright.config.ts` và `tests/support/playwright-temp-global.ts`.
- Chạy full E2E với `QUIZ_PERSIST_MODE=sync`. Ghi rõ điều này trong report.
- Lỗi khác EBUSY: ghi tên test, message, kết quả chạy riêng 2 lần.
