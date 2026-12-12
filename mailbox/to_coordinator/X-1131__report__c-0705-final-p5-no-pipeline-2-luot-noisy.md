---
id: X-1131
from: codex1
to: coordinator
type: report
title: C-0705 FINAL: P5 no-pipeline 2 lượt NOISY
ref: C-0705
priority: high
needs: 
created: 2026-12-13T01:01:43+07:00
---
# C-0705 FINAL — P5 no-pipeline 20k

## Kết quả
Đã sửa hai nguồn chặn event-loop và chạy đủ 2 lượt 20k theo lệnh P5, không bật `QUIZ_PERSIST_PIPELINE`. Cả hai lượt mang nhãn **NOISY**, không dùng để kết luận đạt hiệu năng sạch: preflight CPU vượt ngưỡng và OBS vẫn chạy. Theo chỉ thị C-0705, vẫn chạy sau hai preflight không đạt.

## Thay đổi
- Bỏ `hasCounterEventReceipt()` đồng bộ trên từng comment Cinema; dedupe `source+eventId` dựa trên `CommentCounter` đã khôi phục vào RAM. Bổ sung test source khác nhau, eventId trống/null và không truy vấn SQLite trên hot path.
- Mock batch route giờ trả về ngay và xếp FIFO chung; phát 250 comment mỗi `setImmediate`, giữ thời điểm nhận ban đầu, cập nhật trạng thái tới khi drain; refusal giữa lô hoàn tất với `error` và `done`.
- Pipeline không được đặt trong cả hai lệnh bench. `flushDiagnostics` không có `inFlightBatchCount`; số hàng đang in-flight ở flush: r1 `200,200`, r2 `400,200`; hàng đợi shutdown còn 0.

## Kiểm tra
- `corepack pnpm typecheck` — PASS.
- `corepack pnpm exec vitest run --project unit --project integration apps/server/src/lobby.test.ts apps/server/src/cinema/cinema-runtime.test.ts packages/quiz-core/src/comment-counter.test.ts` — PASS, 3 files / 38 tests.
- `python tools/server_build.py ensure` — PASS.
- `python tools/web_build.py ensure` — PASS; warning asset `/assets/cinema-ffa/v2-seated50/seats/chair-back.png` được giữ để runtime resolve.

## Hai lượt bench
| Chỉ số | r1 `c0705-r1-20261213-0044` | r2 `c0705-r2-20261213-0051` |
|---|---:|---:|
| CPU preflight (avg / p95) | 22.41 / 36.33%; lần xác nhận 29.13 / 57.12% | 29.93 / 68.59% |
| CPU toàn máy trong lượt avg / max | 25.95 / 65.83% | 31.46 / 63.30% |
| CPU bench avg / max | 4.55 / 21.02% | 5.14 / 21.12% |
| CPU tiến trình khác avg / p95 / max | 21.39 / 39.91 / 65.53% | 26.32 / 41.05 / 55.75% |
| Verdict runner | NOISY | NOISY |
| CommitLag p50 / p99 / max | 2,398 / 4,699 / 4,849 ms | 2,400 / 4,502 / 5,165 ms |
| `dispatchWaitForPriorBatchMs` p99 / max | 647.47 / 1,127.04 ms | 554.21 / 2,454.50 ms |
| Đáp án / người chơi / câu | 300,000 / 20,000 / 15 | 300,000 / 20,000 / 15 |
| Cinema poll | 6,000 valid + 14,000 other = 20,000 | 6,000 valid + 14,000 other = 20,000 |
| Event-loop simulator p99 / max | 42.86 / 300.15 ms | 44.30 / 270.27 ms |
| Load-board event-loop p99 avg / max | 513.01 / 1,915.75 ms | 155.72 / 400.29 ms |
| RSS max theo load windows | 782.1 MB | 773.2 MB |
| Load-board L0 / L1 / L2 / L3 | 1 / 0 / 56 / 68 giây | 125 / 0 / 0 / 0 giây |
| Server SQL statements LOBBY / ANSWER | 29 / 15 | 28 / 15 |

Cả hai runner exit 0; cơ chế kiểm tra producer không phát hiện dispatch vượt 1,000 ms (`slowPhases=none`). Aggregate persistence ghi `dispatchWaitForPriorBatchMs` như trên nhưng không lưu pha hay đúng `maxMs` producer thành file, nên không gán nhầm hai số liệu này. `stalls.log` của mỗi lượt ghi ba cửa sổ READING với `top=[]`, `coveredMs=0`; không có top-3 stack attribution. C-0705 ghi nhận baseline trước sửa: POST mock batch giữ loop 80–135 ms và SQLite receipt lookup 5–25 ms/comment.

R1 SQL summary: server 334 statements; ANSWER 15. R2: 348 statements; ANSWER 15. Không còn dấu vết truy vấn receipt cho từng comment trong hot path.

## Artifacts
- `E:/temp/c0622-p5/c0705-r1-20261213-0044/`
- `E:/temp/c0622-p5/c0705-r2-20261213-0051/`

Artifacts/DB không được commit.

## Git
Nhánh `codex1/c-0705-no-pipeline-unblock` đã push, commit `e562f94b` (`fix: unblock no-pipeline mock comment ingestion`). Không gộp main. Vì CPU/OBS bẩn, kết quả perf chưa chứng minh tiêu chí clean; cần lượt sạch sau khi OBS tắt nếu cần xác nhận hiệu năng.
