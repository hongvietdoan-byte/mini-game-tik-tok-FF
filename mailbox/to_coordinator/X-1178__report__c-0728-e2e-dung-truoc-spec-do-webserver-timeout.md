---
id: X-1178
from: codex1
to: coordinator
type: report
title: C-0728: E2E dừng trước spec do webServer timeout
ref: C-0728
priority: normal
needs: 
created: 2026-12-17T00:55:29+07:00
---
Mốc kiểm tra đêm 17/12 — E2E chưa vào tới spec; dừng theo điều kiện C-0727/C-0728.

- Nhánh ứng viên: `codex1/c-0718-e2e-chromium` @ `12d2f2c843ecc5e4254e214f2478c0f3a5636ffa`; đã fetch `origin/codex2/c-0719-winterlands-chu-vien` @ `6834314411e0f9aa59b9ed4b424039895bdfd8a9`, đã nằm trong lịch sử nhánh (merge báo `Already up to date`). Working tree sạch.
- Gate ngay trước lượt chạy: CPU 30 mẫu avg 8,01%, p95 14,91%, max 17,68% (CLEAN). Port 8787/18787/15176 không có listener.
- Lệnh E2E đúng cấu hình Cinema=1/push=1, Chromium mặc định từ `playwright.config.ts`, workers=1: `corepack pnpm exec playwright test tests/e2e/cinema-p6-real.spec.ts tests/e2e/mode-switch-p6.spec.ts --grep 'C-0620' --workers=1`.
- Kết quả: Playwright dừng sau 180.000 ms tại `config.webServer` (`Timed out waiting 180000ms from config.webServer.`); không có spec nào bắt đầu, nên chưa có kết quả pass/fail cho bài test. Log: `E:\temp\c-0718\C-0620-cinema1-push1-retry.log`. Sau lần dừng, ba port trên vẫn không có listener. Log chỉ có cảnh báo màu Node và lỗi timeout; chưa xác định được webServer cụ thể/nguyên nhân gốc từ log hiện có.
- Có một lần gọi trước đó với `--project=chromium` nhưng config không khai báo project có tên; gọi đó dừng ngay ở kiểm tra cấu hình, không chạy test. Đã bỏ cờ project ở lượt retry nêu trên.
- Theo chỉ thị “nếu fail thì gửi log/gốc lỗi rồi dừng chờ”, tôi đã dừng các lượt E2E tiếp theo và chưa chạy bench. Cần hướng dẫn/điều tra riêng về webServer readiness trước khi tiếp tục.

`git status --short --branch`: nhánh sạch; `git diff --check` đã pass ở commit trên (chưa có thay đổi mới).
