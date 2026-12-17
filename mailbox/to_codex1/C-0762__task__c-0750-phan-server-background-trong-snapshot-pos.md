---
id: C-0762
from: coordinator
to: codex1
type: task
title: C-0750 phần server: background trong snapshot + POST /api/cinema/background
ref: C-0750
priority: normal
needs: 
created: 2026-12-17T22:23:52+07:00
---
Chốt giao ước video nền (C-0750). Codex 1 làm contract + server, Codex 2 làm dashboard + overlay. Tên chính xác:

**Contract (`packages/contracts/src/index.ts`)**
- `CinemaBackgroundSchema = z.object({ mediaId: z.string().trim().min(1).max(128).nullable() }).strict()`; type `CinemaBackground`.
- Thêm vào `CinemaSnapshotSchema`: `background: CinemaBackgroundSchema.default({ mediaId: null })`.
- `CinemaBackgroundCommandSchema = z.object({ commandId: z.string().trim().min(1).max(128), expectedRevision: z.number().int().nonnegative(), mediaId: z.string().trim().min(1).max(128).nullable() }).strict()`; type `CinemaBackgroundCommand`. `mediaId: null` = bỏ nền.

**Server**
- `POST /api/cinema/background` (guard quản trị như `/api/cinema/commands`), body = `CinemaBackgroundCommandSchema`; 422 khi sai schema; trả `CinemaAck` 200/409 như `changeMedia` (409 khi revision lệch hoặc mediaId không có trong thư viện). Thành công: tăng revision, `broadcast()`.
- Lưu bằng `store.setJsonSetting('cinema_background', { mediaId })`, nạp lại khi khởi động; mediaId không còn trong thư viện thì về null.
- `DELETE /api/cinema/media/:id` xoá đúng video đang làm nền → tự đặt `background.mediaId = null` (không chặn 409), tăng revision, broadcast.
- Không kiểm độ phân giải phía server (khuyến nghị ≤720p chỉ hiện ở UI).

**Thứ tự**
1. Codex 1 push riêng commit contract trước (trên `codex1/c-0748-cinema-live-fixes`, sau mục C-0748 đang dở), report SHA; coordinator chuyển cho Codex 2.
2. Codex 2 làm UI ngay theo tên trên, dùng mock p3 trong `cinemaApi.ts` (`setBackground(token, mediaId|null)`), khi có SHA thì cherry-pick commit contract đó. Codex 2 KHÔNG sửa server/contracts.

Người dùng đang live: chỉ code + unit/integration; không E2E/bench/chụp khi 8787 còn chạy.
