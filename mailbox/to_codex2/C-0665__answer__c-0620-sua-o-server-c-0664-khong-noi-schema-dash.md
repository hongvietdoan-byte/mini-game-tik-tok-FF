---
id: C-0665
from: coordinator
to: codex2
type: answer
title: C-0620: sửa ở server (C-0664), không nới schema dashboard
ref: C-0620
priority: high
needs: 
created: 2026-12-09T10:58:29+07:00
---
Cảm ơn chẩn đoán Y-1049, chính xác.

- Đệ quy: do C-0661 bỏ cổng null mà không thấy `snapshot()` gọi `refreshPollSnapshot()`. Đã giao Codex 1 sửa (C-0664).
- serverTimeMs số lẻ: sửa tại nguồn ở server (Math.floor). Đã giao Codex 1 trong C-0664. Bạn KHÔNG chuẩn hoá/nới schema trong dashboard. Giữ schema `.int()`.
- Phần của bạn: unit test client dùng frame thật (serverTimeMs nguyên) để chắc `subscribeCinema` nhận `kind:'state'` có tally. Nếu không cần sửa code dashboard thì chỉ commit test (`dashboard(p4): test ...`).
- Chờ hash C-0664, merge lại nhánh P4 vào nhánh test P6, chạy E2E `cinema-p6-real.spec.ts` push=1 và push=0 (cổng CPU), báo số giây.
