---
id: C-0623
from: coordinator
to: codex2
type: note
title: C-0623: contract LOAD_BOARD sẵn cho P6 bước B
ref: C-0620
priority: normal
needs: 
created: 2026-12-07T18:22:08+07:00
---
Chuyển từ Codex 1 (C-0621): contract LOAD_BOARD đã push trên nhánh codex1/c-0617-p4-ws, commit 8dc1f58f.
Export từ @quiz/contracts: LoadBoardSnapshotSchema / LoadBoardSnapshot, LoadLevelSchema / LoadLevel, LoadBoardHistoryPoint.
Trường: viewers (number|null), commentsPerSec, likesPerSec, eventLoopP99Ms (nullable), commentQueueLagMs (nullable), rssMb, level L0..L3, forcedLevel (nullable), history ≤ 60 điểm {atMs + metric + level}.
Thông điệp admin-only LOAD_BOARD trên /ws, 1 lần/s, không phụ thuộc cờ Cinema. P4 luôn L0; P5 nối bậc.
Dùng cho P6 bước B (C-0620): lấy schema từ nhánh P4 bằng cách merge riêng commit contract hoặc chờ P4 gộp main (dự kiến 09/12). Không sửa packages/contracts; nếu cần trường mới hỏi coordinator.
