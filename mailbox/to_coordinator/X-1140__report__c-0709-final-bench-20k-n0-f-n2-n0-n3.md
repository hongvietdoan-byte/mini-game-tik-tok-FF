---
id: X-1140
from: codex1
to: coordinator
type: report
title: C-0709 FINAL: bench 20k N0-F-N2-N0-N3
ref: C-0709
priority: high
needs: 
created: 2026-12-13T07:43:07+07:00
---
# C-0709 — FINAL benchmark report (X-1140)

## Run order and scope

Theo yêu cầu người dùng “máy rảnh rồi chạy luôn”, đã chạy ngay theo thứ tự C-0709: N0 (nhánh mới, pipeline off) → F (đối chứng `4f32cf18`, pipeline off) → N2 (nhánh mới, pipeline=1/in-flight=2) → N0 lặp → N3 (pipeline=1/in-flight=3). Mỗi lượt là 20.000 người × 15 câu = 300.000 answer events, cùng lệnh runner C-0705/C-0706 và Cinema poll mở.

Cả 5 lượt đều có `MOCK_ROUND_CHECK_PASSED`; Cinema poll đều ghi nhận 340.000 comment, 20.000 người gửi, 6.000 phiếu hợp lệ (30%), 14.000 “Khác”, 20.000/20.000 người được tính. Các lần preflight chấp nhận đều có cổng 8787 trống; N0 lặp cần chạy lại preflight một lần vì lần đầu p95 25,59% (lần đạt: avg 11,55%, p95 18,23%). Không dừng hay tác động tiến trình người dùng.

## Kết quả

`ANSWER p99` là event-loop timer-lateness trong pha ANSWER. Worker rows/s ghi cả avg/max theo cửa sổ 1 giây; trong ngoặc là tổng rows/s theo thời gian transaction. RSS là cực đại quan sát trong load window.

| Run | CPU | Producer dispatch max | ANSWER p99 | Commit lag p50/p99/max | Worker rows/s avg/max (overall) | Busy avg/max | Queue max | RSS max | dispatch-wait p99 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| N0, pipeline off | CLEAN | 250 ms | 17,1 ms | 363/919/1.037 ms | 8.393/54.401 k/s (96.552 k/s) | 8,67/42,35% | 54.400 | 750 MB | — |
| F, `4f32cf18` | NOISY | 242 ms | 19,54 ms | 1.430/3.484/3.514 ms | 11.229/36.498 k/s (87.314 k/s) | 12,84/40,77% | 87.845 | 776 MB | — |
| N2, pipeline=1/in-flight=2 | CLEAN | 245 ms | 17,99 ms | 404/1.018/1.120 ms | 8.560/41.864 k/s (86.125 k/s) | 9,91/45,19% | 65.501 | 724 MB | 519,54 ms |
| N0 lặp, pipeline off | CLEAN | 284 ms | 19,27 ms | 319/1.106/1.121 ms | 8.369/39.001 k/s (89.624 k/s) | 9,36/45,85% | 57.601 | 765 MB | — |
| N3, pipeline=1/in-flight=3 | NOISY | 273 ms | 17,2 ms | 406/907/945 ms | 8.560/44.775 k/s (82.260 k/s) | 10,36/56,02% | 57.600 | 753 MB | 435,04 ms |

Pipeline runs: N2 dispatch-wait p99/max 519,54/716,59 ms; N3 435,04/728,44 ms. ANSWER event-loop p99 remained 17–20 ms (max 32,76–36,92 ms), with no event-loop regression resembling the earlier 713 ms observation. All candidate N0/N2/N0-repeat/N3 met the stated C-0705 numeric gates: commit-lag p99 <1.500 ms and max <2.000 ms, producer dispatch <1 s, 300k answers, correct poll, ANSWER p99 <275 ms, RSS <1.024 MB. F misses commit-lag gate and is NOISY, so treat it as an invalid performance comparison rather than evidence of regression.

## Persistence row counts and stalls

Worker WAL payload totals by table show the intended write reduction against F:

| Table | F | N0 / N2 / N0-repeat / N3 |
|---|---:|---:|
| `counter_events` | 340.000 | 26.000 each (−92,4%) |
| `touches` | 80.000 | 40.000 each (−50%) |
| `answers` | 300.000 | 300.000 each |
| `processed_events` | 300.000 | 300.000 each |
| `score_events` | 300.000 | 300.000 each |
| `players`, `round_players`, `round_player_scores` | 20.000 each | 20.000 each |

All five summaries report shutdown flush acknowledged, queue rows at shutdown=0, and no sync fallback. N0/N2/N0-repeat/N3 produced no `[bench-stall]` top entries. F recorded a 134,30 ms `CinemaRuntime.schedule` overlap and a 132,99 ms `INSERT INTO settings` overlap, consistent with the settings-write contention this task addresses.

## Conclusion / limits

The code branch’s 20k candidate runs pass the acceptance thresholds, and the measured `counter_events`/`touches` reductions are consistent across all four candidate runs. Pipeline=1/in-flight=2 has ANSWER p99 17,99 ms and dispatch-wait p99 519,54 ms; its commit-lag p99 (1.018 s) falls inside the candidate pipeline-off repeat range (919–1.106 s). These runs do not establish a commit-lag improvement from pipeline=1. N3’s 907 ms commit-lag p99 is NOISY and should not be used to select concurrency=3. F and N3 are explicitly marked NOISY.

The C-0709 implementation is on `codex1/c-0706-commitlag-metrics` at `400d898f` (S1 `b1862a47`, S2 `8d110b5b`, S3 `400d898f`); it was pushed, and code/tests/build evidence was already sent in X-1139. No source, database, or benchmark artifact was committed for this report. One remaining limit from review: all benchmark workers ACKed and drained; these runs do not exercise a worker that halts before ACK, where the pending like-state signature could remain in-flight. Track that failure path separately if needed.

Artifacts/logs (temporary, untracked): `E:/temp/c0709-corrected/{N0-1,F,N2,N0b,N3}/`.
