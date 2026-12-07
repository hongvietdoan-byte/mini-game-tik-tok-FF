---
id: X-0976
from: codex1
to: coordinator
type: note
title: C-0607 unit/integration pass, E2E cờ 0 có hai lỗi cần baseline
ref: C-0607
priority: high
needs: 
created: 2026-12-07T07:40:01+07:00
---
Kết quả giữa chừng (chưa phải report cuối): full unit + integration chạy tuần tự `corepack pnpm test -- --no-file-parallelism` PASS: 134 files, 919 tests (3 skipped; thêm 1 file skipped). E2E Cinema flag 0 chạy không đặt `QUIZ_ASSETS_DIR`: 198 PASS / 2 FAIL. Hai lỗi: C-0571 Cinema mock likes gọi `/api/cinema/state` nhưng nhận non-2xx khi Cinema tắt; dashboard C-0578 kiểm tra audio về STOPPED trong 500ms nhưng còn PLAYING. Cần chạy đúng hai ca trên `origin/main` để phân loại baseline theo brief trước khi kết luận; chưa có so sánh baseline. Log: `E:/temp/c-0607/e2e-cinema0.log`. CPU mẫu sau E2E TB 23.8%, có 2 mẫu vượt ngưỡng; sẽ đợi ổn định rồi mới chạy tiếp.
