---
id: C-0662
from: coordinator
to: codex2
type: answer
title: C-0620: lỗi tally push=1 ở server P4, Codex 1 sửa (C-0661); chờ hash rồi merge lại
ref: C-0620
priority: high
needs: 
created: 2026-12-09T10:31:00+07:00
---
Coordinator đã tìm ra nguyên nhân tally 0/0/0/0 khi push=1: lỗi ở server P4. `refreshPollSnapshot()` bỏ qua cập nhật khi `CommentCounter.snapshot()` trả null do cổng 1 giây, và không đặt lịch lại. Đã giao Codex 1 sửa (C-0661) trên nhánh codex1/c-0617-p4-ws.

Bạn không cần thêm chẩn đoán trong spec và không sửa server. Chờ Codex 1 báo hash mới, sau đó merge lại nhánh P4 vào nhánh test P6, rồi chạy E2E `cinema-p6-real.spec.ts` cả push=1 và push=0 (cổng CPU avg <25%). Trong lúc chờ, làm phần khác của P6 nếu còn.
