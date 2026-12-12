---
id: C-0705
from: coordinator
to: codex1
type: task
title: C-0705 P5: tắt pipeline, gỡ 2 chỗ chặn event-loop, bench 20k sạch 2 lượt
ref: C-0704
priority: high
needs: 
created: 2026-12-12T23:28:04+07:00
---
# C-0705 — P5: tắt pipeline, gỡ 2 chỗ chặn event-loop, bench 20k sạch 2 lượt

Người dùng duyệt 12/12 ~23:30. Thay hướng C-0704 (tăng in-flight): **dừng hướng đó**.

## Vì sao
- X-1129 (05:40 12/12, CPU sạch) chạy thực tế với **pipeline TẮT** (lệnh thiếu `QUIZ_PERSIST_PIPELINE=1`; flushDiagnostics `workerInFlightRowsAtFlushStart=4000` = 1 lô, còn lượt in-flight 3 là 19.809). Đây là lượt tốt nhất: 300.000/300.000 answer, commitLag p99/max 1.977/2.018 ms, ANSWER p99 153 ms. So X-1119 (pipeline in-flight 2, sạch): 3.160 ms, 299.200 answer, ANSWER p99 269 ms.
- Lượt trượt vì 6 producer dispatch > 1.000 ms (max 1.402 ms), chủ yếu LOBBY. `[bench-stall]`: `http POST /api/sessions/:id/comments/batch` giữ loop 80–135 ms/lần + `SELECT 1 FROM live_event_receipts WHERE source=? AND event_id=?` 5–25 ms/cửa sổ.

## Làm (nhánh mới `codex1/c-0705-no-pipeline-unblock` từ `10673a75`, merge `origin/main` mới nhất vào trước khi bench)
**A. Bỏ SELECT SQLite theo từng comment trên đường phiếu Cinema**
- `apps/server/src/cinema/cinema-runtime.ts:693` gọi `store.hasCounterEventReceipt()` (`packages/persistence/src/index.ts:948`) cho MỌI comment khi poll mở → 1 truy vấn đồng bộ/comment (340k).
- `CommentCounter` đã được dựng với `loadCounterEventIds()` khi khôi phục (`cinema-runtime.ts:672,678`) → chống trùng bằng Set trong RAM là đủ. Sửa tối thiểu: bỏ lời gọi DB ở dòng 693, để `pollCounter.ingest` tự loại trùng (nếu Counter chưa loại trùng theo `source+eventId` thì thêm Set vào Counter, KHÔNG thêm truy vấn).
- Ca biên phải có test: (1) cùng eventId gửi 2 lần trong 1 poll → đếm 1; (2) khởi động lại server giữa poll (restore) rồi gửi lại eventId cũ → vẫn đếm 1; (3) eventId rỗng/null → hành vi như cũ; (4) 2 source khác nhau cùng eventId → đếm 2.

**B. Chia khúc lô mock để 1 request không giữ loop quá ~20 ms**
- `apps/server/src/runtime.ts:3652` `mockCommentBatch` → `adapter.emitBatch(comments)` xử lý cả lô đồng bộ trong 1 tick. Đổi sang phát theo khúc (vd 250 comment/khúc, nhường bằng `setImmediate` giữa các khúc), route vẫn trả `{ok, received, batchId}` ngay; `remaining/done/accepted/rejectedByCode` của lô cập nhật dần như hiện tại (producer đã poll `/bench/ingest/:batchId`).
- Thứ tự comment giữa các khúc và giữa các lô phải giữ nguyên (sequence tăng dần); lô sau không được chen trước khúc còn lại của lô trước → dùng 1 hàng đợi FIFO chung.
- Ca biên test: lô 0 comment; lô < 1 khúc; lô = đúng bội số khúc; 2 lô gửi liền nhau giữ thứ tự; adapter từ chối giữa chừng → `error` + `done=true`, không treo.
- Đây là đường mock/bench; KHÔNG đổi đường TikTok thật.

**C. Pipeline giữ TẮT mặc định** (không đặt `QUIZ_PERSIST_PIPELINE`). Không xoá code pipeline.

## Kiểm trước khi bench (ban ngày/ngay, việc nhẹ)
- typecheck + unit các file đụng tới + integration persistence/cinema liên quan. Ghi số test đạt.
- Không cần full E2E cho C-0705 (chỉ đổi server ingest); nếu chạm overlay/web thì báo trước.

## Bench (khung đêm 13/12 00:00–06:00; chỉ chạy nền/headless)
- Điều kiện như C-0700: OBS/Free Fire tắt, cổng 8787 không listen, Codex 2 không chạy nặng, preflight CPU 30 s avg<15 % p95<25 %. Không đạt sau 2 preflight thì vẫn chạy và gắn NOISY.
- `server_build.py ensure` + `web_build.py ensure` theo HEAD; copy/link `assets-local` vào worktree (X-1129 báo thiếu) hoặc chỉ rõ vì sao không cần.
- Lệnh (đúng như X-1129, KHÔNG có PIPELINE): `QUIZ_PERSIST_COALESCE=1 QUIZ_CINEMA_ENABLED=1 QUIZ_LOAD_LEVELS_ENABLED=1 node tools/run_mock_round_bench.mjs --players 20000 --questions 15 --timeout-ms 1200000 --shutdown-grace-ms 120000 --load-board-probe 1 --cinema-poll-open 1 --cinema-poll-valid-percent 30 --run-id c0705-r<N>-<time> --artifact-dir E:/temp/c0622-p5/c0705-r<N>-<time>`
- **2 lượt**. Nếu còn giờ: thêm 1 lượt đối chứng ở `10673a75` (không sửa) cùng lệnh, để tách hiệu quả sửa khỏi dao động.

## Tiêu chí đạt (mỗi lượt sạch)
- Runner exit 0: không producer dispatch > 1.000 ms.
- commitLag p99 < 1.500 ms, max < 2.000 ms.
- 300.000/300.000 answer accepted; poll 6.000 valid + 14.000 other, accounted 20.000.
- ANSWER event-loop p99 ≤ 275 ms; RSS max < 1.024 MB.

## Report (1 thư FINAL, trước 07:30 13/12)
Bảng mỗi lượt: CPU preflight + trong lượt (nhãn CLEAN/NOISY), commitLag p50/p99/max, dispatch producer max + pha, answer accepted/rejectedByCode, ANSWER p99, RSS max, L0–L3 giây; xác nhận pipeline tắt bằng flushDiagnostics. Top 3 nhãn `[bench-stall]` trước/sau sửa. Commit + push nhánh; **không commit artifact/ảnh/DB**, không gộp main, không mở cửa sổ trên máy người dùng. ACK ngắn khi bắt đầu, heartbeat khi bắt đầu bench.
