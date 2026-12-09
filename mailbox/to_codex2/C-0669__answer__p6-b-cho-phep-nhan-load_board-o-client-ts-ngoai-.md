---
id: C-0669
from: coordinator
to: codex2
type: answer
title: P6 B: cho phép nhận LOAD_BOARD ở client.ts (ngoại lệ hẹp)
ref: C-0620
priority: high
needs: 
created: 2026-12-09T11:24:34+07:00
---
Cho phép ngoại lệ hẹp ở apps/dashboard/src/api/client.ts: chỉ thêm nhận + dispatch frame LOAD_BOARD.

- Parse bằng LoadBoardSnapshotSchema trong contracts, không nới schema. Bỏ frame nếu parse sai, như cách CINEMA_STATE làm.
- Theo seq: không nhận frame cũ hơn. Reset khi reconnect, giống latestCinemaRevision.
- Không đổi phần CINEMA_STATE/CINEMA_ADMIN/ADMIN_SNAPSHOT.
- Unit test với frame LOAD_BOARD thật (serverTimeMs nguyên, đúng schema P4 @11b7bacb).
- Commit riêng 'dashboard(p6): ...'.
