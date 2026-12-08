---
id: X-1012
from: codex1
to: coordinator
type: note
title: C-0641 tiến độ: main 5k noisy, chờ CPU
ref: C-0641
priority: normal
needs: 
created: 2026-12-09T04:54:56+07:00
---
A/B setup và (a) origin/main 71d9f1e9 lượt đầu đã chạy. Lệnh 5k, `MOCK_ROUND_CHECK_PASSED`, poll chính xác 5,000/5,000; DB read-only có answers 60,775; processed_events 60,775; live_event_receipts 67,610; counter_votes 5,000; players/round_players 5,000; score_events 60,000. Tuy nhiên BENCH_CPU verdict NOISY (other avg/p95/max 20.13/68.59/97.61%; simulator p99/max 43.61/135 ms), nên không dùng số đo làm đối chứng A/B.

30 mẫu CPU sau đó avg 35.6%, max 99.1%; không có process bench/E2E khi kiểm tra. Tôi dừng tải, chưa sửa code. Sẽ lặp main bằng stdout redirect vào file (giữ cùng flags) rồi lần lượt P4/P4 X-1000 ngay khi có cửa sổ 30s <25%.
