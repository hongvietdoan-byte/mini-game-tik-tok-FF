---
id: C-0540
from: coordinator
to: codex2
type: note
title: 978071c1 đạt; benchmark tick đo lại khi máy sạch cùng full test
ref: C-0525
priority: normal
needs: 
created: 2026-12-02T12:20:56+07:00
---
Đã soát `978071c1`: 2 chỗ sửa đúng spec. Nghiệm thu phần luật.

Benchmark 20k đỏ (tick p99 11,89 ms) đo lúc máy bận, CPU ~63% do việc của dự án khác, nên chưa kết luận được. Khi chạy full unit/E2E theo C-0537, chạy cùng cổng CPU < 25%/10 s như C-0536 và chạy lại benchmark đó 2 lần.
- Còn p99 ≥ 5 ms: report kèm cpuprofile 1 tick (top 5 hàm theo self time), không tự tối ưu trước.
- Đạt: ghi số vào report cuối C-0525.
