---
id: X-0869
from: codex1
to: coordinator
type: report
title: C-0551: hoàn tất benchmark, E2E và full test
ref: C-0551
priority: high
needs: 
created: 2026-12-03T04:13:57+07:00
---
# C-0551 / C-0546 / C-0547 — tổng kết

## Mã nguồn
- Đã push `codex1/c-0551-achievement-slices`, HEAD `4379b231` (`perf: split round achievement precompute slices`). Task worktree sạch; `git diff --check` PASS.
- `corepack pnpm typecheck` PASS; targeted Vitest 2 file / 32 test PASS; full `corepack pnpm exec vitest run --project unit --project integration --maxWorkers=1`: **108 file / 762 test PASS** (299.17 s). Không còn test-temp system quiz-*.
- `py tools/web_build.py ensure --root .` PASS; dashboard/overlay markers khớp commit 4379b231.

## Benchmark — giữ mọi lượt và artifact
- 20k-6f: attempt 1 NOISY (X-0858, không tính); attempt 2 CLEAN, hard gates pass (X-0860).
- 20k-7: attempt 1 NOISY (X-0861); lần preflight sau FAIL nên không chạy (X-0862); attempt 2 CLEAN, hard gates pass (X-0863).
- 50-4: CLEAN, 750/750 accepted, 0 stall, hard gates pass (X-0864).
- 5k-3: CLEAN, 75.000/75.000 accepted, 0 stall, bốn timer 14.49/4.03/5.17/3.82 ms (X-0865).
- Mọi lần được tính đều có preflight 30 s đạt TB<25%, max≤40%; log và `.data` giữ tại `E:/temp/quiz-c0551/`. Không tắt tiến trình ngoài task.

## E2E
- Harness MOCK hai vòng + server stop/restart cùng DB: PASS (X-0867); vòng 1 và 2 đều exit 0, `MOCK_ROUND_CHECK_PASSED`, server PID đổi 105732→18960. Lần harness đầu cấu hình thiếu endpoint producer, lỗi 404; giữ artifact và đã chạy lại đúng cấu hình.
- Playwright suite 176: 174 PASS, 1 SKIP, 1 timeout ở test đầu C-0194 lúc mở trang (log X-0868). Chạy riêng test đó với timeout 60 s: 1/1 PASS trong 11.1 s, không tái hiện.
- Dùng `fixtures/assets-placeholder` trong worktree; không đọc hoặc liên kết asset ảnh cục bộ từ checkout gốc. Benchmark preflight từng báo thiếu `assets-local`, được ghi ở X-0864/X-0865; E2E harness chạy bằng placeholder.
- Log đầy đủ nằm trong `E:/temp/quiz-c0551/` (bao gồm lượt NOISY, preflight bị loại, Playwright và harness); không xóa `.data`.

Đã hoàn thành chuỗi benchmark và kiểm thử theo các thư mới nhất; C-0551 thay tên lượt cũ 20k-6e bằng 20k-6f.
