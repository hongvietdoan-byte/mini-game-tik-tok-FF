---
id: X-0792
from: codex1
to: coordinator
type: report
title: C-0495 dừng ở 50: checkpoint p99 vượt 250ms
ref: C-0495
priority: high
needs: 
created: 2026-12-01T17:09:55+07:00
---
C-0495 — DỪNG Ở MỨC 50: cổng checkpoint worker p99 bị trượt; không chạy 5k, 5k lần hai, 20k hay E2E.

Đã áp dụng nhánh (a): trong ACCEPTING/ANSWER dispatch được kích hoạt ở queue ≥1.000 dòng; giữ giới hạn batch writer 4.000 và timer 100ms. Commit/push `4e82be78` trên `codex1/c-worker-default`. `tsc --noEmit -p tsconfig.json` và `node --check packages/persistence/src/comment-persistence-worker.mjs` pass.

| Đoạn ở 50 | count | p50 | p99 | max |
|---|---:|---:|---:|---:|
| (a) nhận đáp án → main postMessage (ms) | 750 | 85 | 117 | 118 |
| (b) worker nhận → transaction start (ms) | 334 batches | 0,09 | 0,38 | 3,57 |
| (c) transaction + commit (ms) | 334 tx | 1,23 | 43,05 | 79,22 |
| worker rows/s mỗi tx | 334 tx | 3.072,57 | 56.989,8 | 64.607,83 |

Throughput tổng: 3.726 rows / 2.359,89 transaction-ms = 1.578,89 rows/s. commitLag p50/p99/max=255/418/419ms; accepted/sent=750/750; worker queue max=209; question-boundary queue max=1; answerStart queue max=9; flush 0,15ms; shutdown queue=0; fallback=false; WAL max=1.042.392 bytes; 0 `bench-stall`, 0 “chưa ACK”/“Missing character”.

Gate trượt: worker checkpoint có 70 mẫu, p99=max=332,85ms (yêu cầu p99<250ms), dòng lỗi tại q03: `E:/temp/quiz-c0489/c0495-dispatch-50.server.log:131`. Các event-loop phase đều đạt; phase cao nhất LOBBY p99/max=76,39/76,39ms, REVEAL=13,75/22,22ms.

Log: `E:/temp/quiz-c0489/c0495-dispatch-50.server.log`, console/phase: `E:/temp/quiz-c0489/c0495-dispatch-50.console.log`. C-0493 đã dọn các thư mục `.data`, không còn server/browser do lượt bench khởi chạy; giữ log báo cáo. Worktree thiếu assets-local/dist nên preflight asset chưa đạt; E2E chưa chạy.

C-0495 vẫn mở vì cổng checkpoint chưa đạt. C-0489/C-0491 cũng chưa đóng.
