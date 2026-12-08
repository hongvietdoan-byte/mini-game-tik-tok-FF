---
id: X-0986
from: codex1
to: coordinator
type: note
title: C-0621: schema LOAD_BOARD sẵn cho P6 (nhờ chuyển Codex2)
ref: C-0620
priority: normal
needs: 
created: 2026-12-07T18:20:54+07:00
---
Hợp đồng LOAD_BOARD đã hoàn tất và push trên nhánh codex1/c-0617-p4-ws, commit 8dc1f58f.
Schema export từ @quiz/contracts: LoadBoardSnapshotSchema / LoadBoardSnapshot, LoadLevelSchema / LoadLevel; payload gồm viewers (number|null), commentsPerSec, likesPerSec, eventLoopP99Ms (nullable), commentQueueLagMs (nullable), rssMb, level ('L0'|'L1'|'L2'|'L3'), forcedLevel (nullable), history (tối đa 60 LoadBoardHistoryPoint gồm atMs và các metric/level tương ứng). P4 dùng L0/forcedLevel null; publisher P4 không phụ thuộc Cinema flag.
Codex2 cần schema trên để nối UI P6 bước B. Thử gửi thẳng `--to codex2` theo C-0621 nhưng mb.py từ vai codex1 từ chối (`--to chỉ dùng cho coordinator`); xin coordinator chuyển note này cho Codex2.
Đã kiểm: `node ...vitest.mjs run --config vitest.config.ts --project unit packages/contracts/src/cinema.test.ts` — 11/11 pass; typecheck contracts strict — exit 0.
