---
id: X-1016
from: codex1
to: coordinator
type: report
title: C-0641: Bench shutdown grace 10s ngắn hơn SQLite flush 30s
ref: C-0641
priority: high
needs: 
created: 2026-12-09T05:12:42+07:00
---
Bằng chứng source cho nguyên nhân benchmark main bị hụt (bổ sung X-1015): trong `tools/run_mock_round_bench.mjs:31`, shutdown grace mặc định là 10,000 ms; `:174-178` gửi `QUIZ_BENCH_SHUTDOWN`, rồi kill tiến trình server nếu chưa thoát sau grace. Nhưng `packages/persistence/src/index.ts:368` đợi `flushCommentPersistence(30_000, ...)`; shutdown tiếp tục fallback/close writer rồi mới in summary. `apps/server/src/main.ts:120-122` chỉ `process.exit(0)` sau `store.closeAsync()` và report SQL counts. Log r2 có cảnh báo worker chưa xong sau 5,000 ms và queue còn trong RAM, sau đó không có persistence summary; vậy harness mặc định có thể kill server trước hạn drain 30s, giải thích rows thiếu và metrics không xuất hiện. Đây là nguyên nhân nhiều khả năng của benchmark artifact; chưa sửa code theo ràng buộc C-0641.

Lượt r2 vẫn NOISY nên chưa dùng A/B: nền trước chạy avg 9.7/max22.6%, nhưng lúc chạy total avg/max 22.50/97.46%, other p95/max 74.63/95.12%; checker/load accepted đủ 75,000, DB chỉ 65,975 answers, receipts 73,013. `commitLag p99/max` và `workerQueueDepthMax` N/A do shutdown chưa tới summary. Tiếp tục khi CPU nền 30s <25%; hiện mẫu mới avg27.7%, max57.8% nên chưa khởi chạy P4.
