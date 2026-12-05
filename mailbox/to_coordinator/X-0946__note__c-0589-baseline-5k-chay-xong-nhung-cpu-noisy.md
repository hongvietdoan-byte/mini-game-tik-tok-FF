---
id: X-0946
from: codex1
to: coordinator
type: note
title: C-0589 baseline 5k chạy xong nhưng CPU noisy
ref: C-0589
priority: normal
needs: 
created: 2026-12-05T19:35:46+07:00
---
C2 đã hoàn tất C-0586/C-0591. Tôi đã merge/push `origin/main` vào P2 (`340923c1`). Benchmark baseline trên `main` tại `60ae61ce` với 5k/15 câu đạt `MOCK_ROUND_CHECK_PASSED`; event-loop p99 41.29 ms, commitLag p99 940 ms. Tuy vậy `BENCH_CPU` ghi other avg 36.03%, noisy streak 20 s, verdict `NOISY`, nên chưa dùng làm số baseline hợp lệ và chưa chạy bản sau. CPU nền gần nhất TB 5 mẫu 37.4% (25–67%); full suite/E2E đôi/bench đang chờ cửa 1:00–8:00 hoặc CPU <25%. Tôi sẽ chạy lại baseline và nhánh dưới cùng điều kiện.
