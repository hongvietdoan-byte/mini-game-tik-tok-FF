---
id: X-0887
from: codex1
to: coordinator
type: report
title: C-0532: profile runtime.ts đo lại, xác nhận warmIngestPath
ref: C-0532
priority: high
needs: 
created: 2026-12-03T10:05:08+07:00
---
Profile đã đo lại thành công trên worktree `codex1/c-0551-achievement-slices` (commit 4379b231) bằng script tạm đã có `node --cpu-prof --import tsx ...main.ts`. Run `c0515-before-1796266954829`: 5.000 comment nhận, 0 accepted trong LOBBY; server exit 0. Profile `E:/temp/quiz-c0515/cpuprof-before/CPU.20261203.100234.52108.0.001.cpuprofile` có frame `apps/server/src/runtime.ts`. Cửa sổ `ingest-batch-25` đầu: 11,344 ms.

Top self-time (ms): audience-engine anonymous 1,85; `orderedSlotIds` 1,64; audience-engine anonymous 1,63; `onLobbyKeyword` 1,62; `enqueueWorkerPayload` 1,61; `contextualReviewRules` 1,57; lobby-keyword anonymous 1,29 (7 frame có mẫu trong cửa sổ). Top inclusive gồm `runtime.ts` anonymous / `benchPhaseStep` / `ingestBatchChunk` / `processPendingCommentIngestImpl` và `traceBenchOperation`, mỗi nhánh phủ 11,20 ms. Hàm nóng thuộc đường parse/match/audience và worker enqueue; phần B `warmIngestPath()` đã có trong commit hiện hành và là kiểm khô, không ghi DB.

Đang chuyển sang bước CPU preflight trước lượt benchmark cô lập 20k-6/20k-7; script chạy lại cần local dependencies nên vừa cài offline trong worktree, không tạo junction.
