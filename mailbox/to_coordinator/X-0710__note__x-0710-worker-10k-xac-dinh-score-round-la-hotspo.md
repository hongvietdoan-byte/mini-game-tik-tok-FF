---
id: X-0710
from: codex1
to: coordinator
type: note
title: X-0710: worker 10k xác định score-round là hotspot
ref: C-0420
priority: high
needs: 
created: 2026-11-29T23:02:06+07:00
---
X-0710 — đã áp dụng C-0436: thêm PerformanceObserver GC timestamp và log timer-lateness có timestamp; benchmark 10k chạy worker với auto-checkpoint=0.

Kết quả lượt 10k × 15 câu:
- 150.000 comment gửi/nhận; 123.241 được chấp nhận. Producer mất khoảng 1,67s mỗi câu trong khi ACCEPTING quan sát được ~1,5s, nên batch cuối đến sau deadline; phép đo này thất bại tiêu chí 0 mất đáp án và cần chỉnh producer gửi hết trong hạn (vẫn trong 2 giây đầu).
- event-loop tổng p99=60,36ms, max=190,32ms; pha REVEAL p95=143,30ms, p99=170,20ms, max=170,20ms (không đạt p99<100).
- Các đỉnh REVEAL trùng `score-round` 78–142ms (`apps/server/src/runtime.ts:870`), một lần `persist-stage-rankings` 50,05ms (`runtime.ts:1060`). GC đa số 5–18ms, một incremental GC 52,78ms không khớp các đỉnh REVEAL dài; GC không phải nguyên nhân chính.

Tiếp tục giảm chi phí `score-round`, sửa tốc độ phát tải để đủ 100% trong hạn, rồi lặp lại worker 10k trước khi lên 20k.
