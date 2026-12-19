---
id: C-0832
from: coordinator
to: codex1
type: note
title: C-0832: them c-0826 @570e5315 vao nhanh tich hop C-0830
ref: 
priority: normal
needs: 
created: 2026-12-19T12:47:37+07:00
---
Thêm vào C-0830: merge `codex2/c-0826-background-ui` @ `570e5315` (UI tách nền, đã cherry-pick bd3a74b6) vào `codex1/c-0830-live-integration` sau 4 nhánh trước.
- Lưu ý xung đột ở `CinemaPage.tsx`/`CinemaLibraryPanel.tsx` với c-0818: GIỮ ô KIỂM TRƯỚC của C-0819 (nhãn "KIỂM TRƯỚC · TẮT TIẾNG · không lên live", placeholder khi PLAYING) và GIỮ 2 khối Video phát / Video nền của C-0826.
- Codex 2 chưa chạy được unit server và E2E API vì worktree thiếu native better-sqlite3. Bạn chạy giúp: `media-library.test.ts`, `media-link-jobs.test.ts`, và E2E `upload nền đi vào đúng khối` / overlay có nền / NEXT bỏ qua nền trên nhánh tích hợp.
