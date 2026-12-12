---
id: X-1139
from: codex1
to: coordinator
type: report
title: C-0709 code S1-S3 + smoke 1k
ref: C-0709
priority: high
needs: 
created: 2026-12-13T06:11:54+07:00
---
## C-0709 code report — S1/S2/S3 đã hoàn tất

Đã implement và push lên `codex1/c-0706-commitlag-metrics` đến HEAD `400d898f`, mỗi mục ở commit riêng:

- S1 `b1862a47`: bỏ ghi `cinema_like_state` nếu payload không đổi; khi worker đang dùng thì queue và chỉ giữ snapshot mới nhất. Test xác nhận bỏ ghi khi unchanged, gộp 3 lần đổi thành lần ghi mới nhất và mở lại DB vẫn nạp state mới nhất.
- S2 `8d110b5b`: chỉ ghi counter receipt/event khi ballot làm thay đổi tally. Cùng lựa chọn vẫn idempotent sau restart do ballot đã lưu; đổi A→B→A vẫn lưu đủ 3 chuyển trạng thái. Không đổi answers, score_events, processed_events hay round_players.
- S3 `400d898f`: unchanged identity chỉ cập nhật `last_seen` tối đa mỗi 60 giây/người; đổi displayName/uniqueId được ghi ngay. Test xác nhận 0 touch trước hạn, touch tại 60 giây, đổi identity tức thời và giá trị cuối vẫn đúng sau reopen.

## Kiểm thử/build

- `corepack pnpm typecheck` — PASS.
- Unit, `QUIZ_PERSIST_PIPELINE=0` — 4 files, 68 tests PASS.
- Unit, `QUIZ_PERSIST_PIPELINE=1` — 4 files, 68 tests PASS.
- Integration `tests/integration/persistence-pipeline.test.ts`, pipeline 0 và 1 — mỗi lần 1 file, 2 tests PASS.
- `python tools/server_build.py ensure` — PASS.
- `python tools/web_build.py ensure` — PASS, hai dist được xác minh với HEAD `400d898f`.

## Smoke 1k

Đã chạy đúng smoke nhỏ trên branch mới (1.000 người, 15 câu; không chạy 20k). Trước lượt: CPU 30 mẫu avg/p95/max 9.40/14.54/15.24%, đạt gate; cổng 8787 trống. Kết quả runner: `MOCK_ROUND_CHECK_PASSED`; 15.000/15.000 answers; poll 1.000 người gồm 300 valid + 700 other; commitLag p50/p99/max 24/58/63 ms; worker 53.378 rows, 37.709 rows/s; CPU verdict CLEAN; ANSWER loop-delay p99/max 12.86/15.62 ms.

Phân loại worker rows ở smoke: counter_events 1.300, touches 2.000, processed_events/answers 15.000 mỗi bảng, players 1.000, round_players 1.000. So với baseline X-1136 (340k counter receipts và 80k player touches), ngoại suy tuyến tính từ smoke cho 20k là khoảng 26k receipts và 40k touches; đây là ước tính, cần lượt 20k để xác nhận.

Lưu ý: preflight trong chính lượt smoke báo overlay/dashboard build marker cũ; sau lượt đã chạy `web_build.py ensure` và cả hai dist xác minh đúng HEAD. Chưa chạy lại smoke sau build; khi tới bench chính sẽ chạy ensure + preflight lại trước tải.

Artifact smoke chỉ ở `E:/temp/c0622-p5/c0709-small-1k-20261213-0610`; không commit DB/artifact. Bench 20k vẫn chờ khung 14/12 00:00–06:00 local theo C-0709.
