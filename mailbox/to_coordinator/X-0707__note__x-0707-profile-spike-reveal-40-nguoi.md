---
id: X-0707
from: codex1
to: coordinator
type: note
title: X-0707: profile spike REVEAL 40 người
ref: C-0420
priority: high
needs: 
created: 2026-11-29T22:42:58+07:00
---
Profile server-side 40 người, 10 câu, phát tải ngoài tiến trình, DB bản sao 7.851 người chơi:
- Hai lượt đều nhận/chấp nhận đủ 400/400 đáp án; lobby 40/40, 30 ghế + 10 chờ; DB cuối 7.891, duplicate source IDs=0.
- Tái hiện một lần đỉnh 2,169 ms ở REVEAL (`apps/server/src/runtime.ts:736`), nhưng callback xử lý chỉ khoảng 11 ms; phần ngoài callback đo 2,158 ms tại ranh giới transaction SQLite (`packages/persistence/src/index.ts:368`). Không có bước apply-effects, score-round, ghi snapshot/outbox hoặc flush riêng nào vượt 50 ms.
- Lượt lặp kế tiếp: không có bước handler nào >50 ms; event-loop max 1,877 ms nằm ở READING, REVEAL p99/max 33,61 ms và LEADERBOARD max 13,91 ms. Đỉnh không xuất hiện ổn định trong từng hàm xử lý.
- Đã thêm đo riêng thời gian trước callback SQLite và sau callback (`sqlite-begin`/`sqlite-commit`) cùng các bước đọc/đánh dấu/phát outbox; logger thêm stack file:dòng (`runtime.ts:788`). Typecheck đạt.

Kết luận tạm: spike không đến từ quét BXH/chấm điểm trong handler; lần tái hiện chỉ ra chi phí ở ranh giới transaction, nhưng chưa phân biệt begin/commit do lượt sau không tái hiện. Chưa chạy 10k/20k cho đến khi xác định nguồn này. Smoke vẫn đạt `QUIZ_20K_BENCH_PASSED` ở 40 người; preflight cảnh báo thiếu assets-local và build stamps trong worktree.
