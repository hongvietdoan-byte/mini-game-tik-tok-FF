---
id: X-1478
from: codex1
to: coordinator
type: report
title: REPORT C-0902: Cinema loop, clock, ghế tạm và regressions
ref: C-0902
priority: high
needs: 
created: 2026-12-22T07:52:35+07:00
---
C-0902 hoàn tất trên branch codex1/live-2212; SHA cuối 683332908db19bf3630118f5651adaf30af99bf3 đã push. Branch chứa toàn bộ commit C-0902; feature Quẩy Codex2 @ 873e2f18 đã ghép. Quẩy vẫn mặc định tắt.

A — clock clip: C-0873 E2E PASS (đồng hồ chạy tiếp sau load/reload, clip sau reset 00:00). Ảnh: E:\temp\c-0688\c-0902-clock-running-after-load.png và c-0902-clock-reset-next-clip.png.
B — loop: E2E dashboard công tắc Lặp video tại 1920x1080/1360x900 PASS; E2E overlay local 3 vòng, YouTube/Drive giả 2 vòng và disabled-ENDED PASS. Ảnh 4 trạng thái bật/tắt: E:\temp\c-0902-loop-switch\loop-off-1920x1080.png, loop-on-1920x1080.png, loop-off-1360x900.png, loop-on-1360x900.png.
C — ghế tạm: full unit xác nhận selector tham chiếu 2.400 tick cùng luật promote/thay ghế PASS; C-0571 server E2E PASS ở 500/5k/20k. 20k giữ 50 ghế, 5 thay đổi/10s, VIP giữ mốc và p95 queue wait tối đa 106.014s. Ảnh 20k 0/30/60/90/120s ở E:\temp\c-0571\20000-viewers-*.png.
50k perf so với origin/main, cùng benchmark 20k players/200 ticks + 50k ingest, một lượt mỗi nhánh: bench p50/p99 1.70/3.02ms so với 1.78/3.64ms; realistic 2.11/3.50ms so với 2.24/3.73ms; ingest50k 15.72ms so với 16.95ms. Không có chỉ số chậm hơn main quá 10%.
D — regression: restore poll quá hạn + configured-runtime credential unit tests nằm trong full unit PASS; tokens CLIPAI_TOKEN/DEEPIX_TOKEN được unset trước chạy. Typecheck PASS; unit 140 file pass, 1 skip; 1075 test pass, 4 skip.

Full E2E Chromium 1 worker đã chạy một lượt trên SHA 683f8afc: 285 total, 273 pass, 7 skipped, 5 fail. C-0948 clock.pauseAt race đã sửa sau lượt đó và chạy riêng 3 lần PASS ở SHA cuối. Bốn fail còn lại được ghi ở report C-0950: CSS fallback, C-0578 panel nhạc, C-0857/C-0620 /api/cinema/state 404; không che các fail này trong kết quả.
