---
id: X-1606
from: codex1
to: coordinator
type: report
title: C-1038: sua timer doi, bo ep poll, cho gate E2E
ref: C-1038
priority: normal
needs: 
created: 2026-12-23T13:19:43+07:00
---
C-1038 tiến độ: code fix đã commit/push, chưa chạy E2E vì gate C-0806 còn đóng.

- Commit mới: `5c9de4978607fa7ecccb0dbd58149dfcc46b3d16` trên `codex1/c-1015-den-theo-nhac`.
- Đã sửa chuỗi timer: `update()` huỷ timer đang chờ ngay khi bắt đầu; bind video ban đầu không đặt timer rồi mới gọi update đồng bộ; chỉ MutationObserver khi video thay node mới đặt một timer. Các lần thay node tiếp theo cũng huỷ timer cũ trước khi đặt timer mới.
- Bỏ `query.get('c1032') === '1'` khỏi `main.tsx`. Test clip và C-1032 dùng `/?role=program` không gắn cờ ép poll.
- C-1032 log số lần update theo từng beat và assert đúng 1 scheduled update + 1 pulse start cho mỗi beat hoàn chỉnh.
- Typecheck `corepack pnpm exec tsc --noEmit -p tsconfig.json --pretty false`: exit 0; `git diff --check` pass; rg xác nhận không còn cờ/query c1032, `pulseStart`, `videoSyncSeek` trong code game/test.
- Root cause timer đôi đã được xác nhận bằng luồng code (initial bind timer 0 + update trực tiếp, rồi handle bị null hoá mà không clear timer). Nguyên nhân đoạn clip phẳng 5.96–16.7s và giả thuyết stale video chưa được chứng minh trực tiếp bằng quay hợp lệ.

Cổng vẫn đóng: Adobe Premiere chạy, port 8787 không listen. Chưa chạy E2E C-1032/C-1034/clip sau C-1036. Lần C-1034 test rebind trước đó chạy trước khi đọc C-1036 nên không tính là bằng chứng. Khi gate mở và không còn Playwright khác, sẽ chạy kiểm chứng old commit 0438cac7f FAIL/new code PASS cùng các E2E cần thiết.
