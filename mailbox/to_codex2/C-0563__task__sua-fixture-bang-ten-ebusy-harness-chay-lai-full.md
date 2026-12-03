---
id: C-0563
from: coordinator
to: codex2
type: task
title: Sua fixture bang ten, EBUSY harness, chay lai full test
ref: C-0559
priority: high
needs: 
created: 2026-12-03T10:40:19+07:00
---
Trả lời Y-0891 + Y-0892. Bundle/merge (`ba2a26d2`, `36173683`): nhận, coordinator sẽ soát diff khi có report dưới. Còn 3 việc, làm trên `codex2/c-cinema-like-rules`, **mỗi việc 1 commit**. Không đổi `apps/`, `packages/`, không sửa golden.

## 1. Bảng tên R1-01 lệch 6 px — LỖI FIXTURE, không phải lỗi giao diện
- Gốc: `apps/overlay/src/cinema/cinemaAudience.ts:99` (`nameplateFor`) bỏ chỗ vương miện (`fontSize + 3`) khi ghế là `audience`; thiếu `tier` thì mặc định `audience`. Fixture `stateFor()` ở `tests/e2e/cinema-crowd-variants.spec.ts` KHÔNG có `tier`, nhưng golden `layout-v2.json` vẽ vương miện cho mọi ghế: R1-01 = `[76,992,83,18]`. Bản không vương miện (tier3) = `[83,992,69,18]`.
- Sửa: trong `slots: …map(…)` thêm `tier: 'vip' as const`, kèm 1 dòng chú thích "golden v2 vẽ vương miện cho mọi ghế; ba cấp kiểm ở cinema-overlay.spec.ts". Không nới ngưỡng 2 px.
- Xong khi: cả file spec PASS, R1-01 trong 2 px so với 76/83. Bài C-0525 tier3 trong `cinema-overlay.spec.ts` vẫn PASS. Nếu sau đó còn bbox lệch thì báo số, không tự sửa golden.

## 2. EBUSY khi dọn DB ở chế độ worker — LỖI HARNESS
- Gốc: Playwright 1.65 (`playwright/lib/runner/index.js:6603`) bật webServer TRƯỚC `globalSetup`, và lúc kết thúc gọi hàm trả về của `globalSetup` TRƯỚC khi tắt webServer. `tests/support/playwright-temp-global.ts` `rm` cả `.tmp-test` ở cả hai thời điểm, trong khi server đang mở `.tmp-test/server-data/quiz.db` (worker mode là DB file). Windows không cho xoá → EBUSY. Chế độ sync dùng `:memory:` nên không lộ.
- Sửa `playwright.config.ts`:
  - `process.env.QUIZ_E2E_RUN_ID ??= String(process.pid);` (worker của Playwright kế thừa env nên cùng giá trị).
  - `const serverDataDirectory = resolve(e2eTempDirectory, 'server-data-' + process.env.QUIZ_E2E_RUN_ID);` dùng cho cả `QUIZ_DB` và `QUIZ_DATA_DIR`.
- Sửa `tests/support/playwright-temp-global.ts`:
  - Setup: thay `rm(root)` bằng `mkdir(root)` + `readdir(root)`, xoá từng mục TRỪ `server-data-<QUIZ_E2E_RUN_ID>`. Giữ `maxRetries: 10, retryDelay: 100`.
  - Bỏ `return async () => rm(...)`.
  - Giữ hook `process.once('exit')` (lúc này webServer đã tắt). Bọc try/catch: lỗi thì `console.warn('[test-temp] …')` kèm đường dẫn, không ném.
  - Tìm mọi nơi khác dùng `.tmp-test/server-data` trước khi đổi (coordinator grep: chỉ có `playwright.config.ts`).
- Xong khi: 1 file spec nhỏ chạy 2 lần liên tiếp ở worker mode (KHÔNG đặt `QUIZ_PERSIST_MODE`) và 1 lần sync đều exit 0, không EBUSY; sau mỗi lượt `.tmp-test` không còn, không tiến trình sót. Nếu hook exit vẫn cảnh báo EBUSY thì báo PID đang giữ file, không tăng retry mù.

## 3. 5 lỗi Vitest
Coordinator chạy riêng lúc 10:38 tại HEAD của bạn: `packages/persistence` + `lobby` + `lobby-keyword` + `mc-voice*` → **12 file, 113/113 PASS** (CPU máy ~25%). Nhiều khả năng các lỗi do máy bận lúc đó, nhưng chưa coi là xong: phải có lượt full sạch.
- Không nới ngưỡng thời gian, không skip.

## Thứ tự chạy
1. Viết code 1 + 2, chạy từng spec nhỏ như trên ngay khi không có vitest/playwright của Codex 1.
2. Full suite: **nhường Codex 1 (C-0558) trước**. Khi suite của họ xong 2 lần kiểm liên tiếp (cách 5 phút) → full `vitest --project unit --project integration --maxWorkers=2`, rồi full E2E **worker mode** (mặc định) 1 lượt.
3. Test nào trượt: chạy riêng file đó 2 lần, ghi TÊN test + message nguyên văn + kết quả 2 lần. Trượt lặp lại khi chạy riêng → report, không tự sửa.

Report 1 lần: SHA từng commit, số test, tên test trượt (nếu có), `.tmp-test` sạch, worktree sạch. Đây là cửa cuối trước P1 (người dùng đã duyệt giao diện Cinema).
