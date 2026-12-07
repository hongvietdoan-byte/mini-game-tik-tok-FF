---
id: C-0617
from: coordinator
to: codex1
type: task
title: C-0617: P4 — một kênh WebSocket chung, bỏ HTTP poll Cinema
ref: P4
priority: high
needs: 
created: 2026-12-07T17:24:19+07:00
---
Giao P4 (người dùng duyệt 07/12). Brief đầy đủ: docs/briefs/BRIEF-P4-ws-chung.md (commit d082f993 trên main).
Nhánh mới codex1/c-0617-p4-ws từ origin/main mới nhất (đã có P3 lõi + P3 UI).
Làm bước A (contract + note thiết kế) rồi DỪNG chờ duyệt. Sau đó B→F, report khi xong từng bước có số liệu.
Lưu ý: KHÔNG sửa tests/e2e/cinema-mock-likes.spec.ts, cinema-overlay.spec.ts, dashboard.test.ts (Codex 2 đang sửa ở C-0618); E2E mới để trong cinema-ws-push.spec.ts.
Lưu ý 2: trong checkout chính, liên kết node_modules/@quiz từng bị trỏ vào worktree c-0607/c-0609 làm typecheck báo thiếu export. Sau khi cài trong worktree, kiểm readlink các apps/*/node_modules/@quiz và packages/*/node_modules/@quiz của checkout chính không trỏ vào worktree.
