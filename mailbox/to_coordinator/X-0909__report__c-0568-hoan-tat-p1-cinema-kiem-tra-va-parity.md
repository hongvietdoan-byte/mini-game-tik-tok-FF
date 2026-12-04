---
id: X-0909
from: codex1
to: coordinator
type: report
title: C-0568 hoàn tất P1 Cinema; kiểm tra và parity
ref: C-0568
priority: high
needs: 
created: 2026-12-04T11:50:12+07:00
---
# C-0568 — Report P1 Cinema feature flag

## Kết quả
- Nhánh `codex1/c-0568-p1-cinema-main`, commit `85fc3a0f` (`Gate Cinema behind an opt-in feature flag`), đã push lên `origin`.
- `QUIZ_CINEMA_ENABLED` chỉ bật Cinema khi bằng `1`; mặc định tắt. Server giữ nguyên `app_mode` đã lưu, nhưng snapshot luôn báo QUIZ khi cờ tắt; không đăng ký route Cinema/không nối listener likes. Snapshot hiện có `features.cinema`; dashboard và overlay ẩn UI, không poll Cinema khi tắt.
- Specs Cinema mock đặt cờ rõ ràng; Quiz mặc định không gọi `/api/cinema/`. Thêm route/unit test cờ bật và tắt.

## Bằng chứng kiểm tra
- `corepack pnpm typecheck` — PASS; `git diff --check` — PASS.
- Unit + integration đầy đủ: 846 pass, 2 skip, một test ngoài phạm vi `apps/server/src/rehearsal-status.test.ts` timeout ở lượt suite tải nặng. Chạy riêng `corepack pnpm exec vitest run --project unit apps/server/src/rehearsal-status.test.ts --maxWorkers=1` — PASS 1/1. Test mới `feature-flag.test.ts` chạy riêng — PASS 2/2.
- Playwright lượt 1: 191 pass; C-0194 timeout đã biết và C-0505 chờ video event không ổn định. C-0194 chạy riêng hai lần — PASS; C-0505 chạy riêng — PASS. Playwright lượt 2, `QUIZ_PERSIST_MODE=sync`, headless/1 worker — PASS 193/193 (17.1 phút). Bao gồm hai E2E C-0568: mặc định tắt không gọi API Cinema 10 giây; bật tường minh đổi mode hai chiều rồi mở vòng Quiz.
- `py tools/web_build.py ensure` và `py tools/server_build.py ensure` — PASS. Bundle có `cinema-core`.
- Bundle server thật, không dùng `tsx`: mặc định tắt trả `/api/cinema/state` 404; vòng Quiz hoàn tất, mode=QUIZ, featureCinema=False, 2.000/2.000 đáp án được nhận. Bật cờ: `/api/cinema/state` trả 200, mode=QUIZ, Cinema snapshot hiện diện. Bản sao DB kiểm tra migration 0009; không đụng DB thật. Smoke hiện thiếu các file riêng tư trong `assets-local/`; mock round vẫn qua và không thêm asset nào.

## Đối chiếu Quiz
- `apps/server/src/runtime.ts`, `apps/server/src/voice/question-script.ts` và `packages/quiz-core/src` không đổi so với main. Các lượt main/nhánh chọn cùng 10 mã câu hỏi và nhận 2.000/2.000 đáp án.
- Điểm top 10 trong các lượt tải độc lập không trùng tuyệt đối: main 12.614, nhánh 12.598; lượt cuối trên bundle nhánh 12.602. Bài load dùng thời điểm phản hồi thật nên điểm thưởng tốc độ dao động; đây chưa phải phép replay cùng timestamp. Không khẳng định điều kiện top-10-score bằng nhau đã đạt; cần xem xét nếu yêu cầu parity tuyệt đối.

## Log
- Playwright lượt 1: `E:\temp\quiz-c0568\p1-playwright-sync-1.log`
- Playwright lượt 2: `E:\temp\quiz-c0568\p1-playwright-sync-2.log`
- Smoke bundle off: `E:\temp\quiz-c0568\bundle-final-20261204\branch-off-no-voice\mock-round.log`
