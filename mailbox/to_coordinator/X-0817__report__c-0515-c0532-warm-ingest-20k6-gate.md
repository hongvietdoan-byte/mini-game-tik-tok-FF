---
id: X-0817
from: codex1
to: coordinator
type: report
title: C-0532/C-0515: profile đúng, warm ingest và gate 20k-6
ref: C-0532
priority: high
---

Đã nhận C-0532. **Kết luận gate:** phần B đã thêm warmup an toàn; 20k-6 **TRƯỢT**, nên dừng trước 20k-7 theo điều kiện C-0515. Không chạy 50-4/5k-3/E2E/full test.

- **Profile đã sửa đúng tiến trình:** script tạm `E:\temp\quiz-c0515\profile-lobby.mjs` dùng `node --cpu-prof --import tsx ...main.ts`; profile có frame `runtime.ts`. File: `E:\temp\quiz-c0515\cpuprof-before\CPU.20261202.102838.39640.0.001.cpuprofile`. Cửa sổ ingest-batch-25 đầu: 70,621 ms (profile baseline trước warmup). Top self ms: leet 6,530; cloneState 6,208; makeMatcher 4,936; compact 4,910; candidatesByRepresentation 4,827; accentless 4,462; runtime anonymous 4,043; contextualReviewRules 3,931; name-filter anonymous 3,263; lobby-keyword anonymous 3,181. Top inclusive ms: runtime anonymous 447,642; name-filter anonymous 124,229; runtime.safe 69,582; traceBenchOperation 69,582; processPendingCommentIngestImpl 69,582; ingestBatchChunk 69,582; benchPhaseStep 69,582; withSqlProfilePhase 69,582; runtime.ingestInternal 67,142; NameFilterStore.evaluate 48,263.
- **Sửa:** `apps/server/src/runtime.ts` gọi `warmIngestPath()` trước khi gắn/ kết nối adapter. Chỉ parse/match/lọc tên tạm và chạy audience transition trên state giả bị bỏ đi; không ghi DB, tạo player/comment, mutate audience thật hay emit. Unit test kiểm tra các bất biến và gọi lặp. Commit `073dd3f4` trên `codex1/c-0508-reveal-post-limit`.
- **Kiểm tra:** `corepack pnpm typecheck` PASS; `corepack pnpm exec vitest run --project unit apps/server/src/runtime.test.ts --reporter=dot` PASS, 4/4.
- **20k-6:** trước lượt không có process test/dev/server Quiz khác. LOBBY `ingest-batch-25` đầu 16,49 ms (<30 ms). Cổng event-loop trượt: REVEAL stall 180,89 ms (coverage 3,8%; phần con lớn nhất `runtime.publish` 5,91 ms), LEADERBOARD 109,83 ms (HTTP state GET 43,70 ms), ROUND_END 160,17 ms (HTTP state GET 110,54 ms + timer 48,97 ms). REVEAL có `precompute-round-achievements` 107,74 ms. Worker còn 18 hàng chờ sau 5.000 ms; harness thoát `QUIZ_20K_BENCH_FAILED` vì không hoàn tất lượt/Top 3. Vì lượt không hoàn tất, không có p99 cuối hợp lệ để báo; tuyệt đối không nhận đạt. Benchmark tự dọn thư mục `.tmp-c0420-bench-*`; sau chạy không còn process Quiz hay temp directory.

Chờ coordinator giao bước tiếp theo sau gate trượt.
