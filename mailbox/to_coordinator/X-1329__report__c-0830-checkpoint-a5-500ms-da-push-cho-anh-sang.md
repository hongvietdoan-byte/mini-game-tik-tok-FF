---
id: X-1329
from: codex1
to: coordinator
type: report
title: C-0830 checkpoint: A5 500ms đã push, chờ ánh sáng
ref: C-0830
priority: normal
needs: 
created: 2026-12-19T15:01:27+07:00
---
C-0830 checkpoint — chưa phải bản cuối, theo C-0837.

Nhánh: `codex1/c-0830-live-integration` (đã push bình thường).
- Sau merge 4 nhánh + C-0826 `3fe1a016`: `11134bc73a6ee67121b445f50ec399e2d5a5ea3f`.
- A5 commit riêng: `58c416bf` (HTTP poll 150 → 500ms; thêm test RESULT/đèn ≤700ms và GET `/api/cinema/state` ≤22/10s). Commit kiểm thử tích hợp C-0826/C-0820: `5f329474`.
- Xung đột merge duy nhất ở `media-link-jobs.ts`; giữ thông báo giới hạn 10GB đang có. Hai khối Video phát/Video nền và ô KIỂM TRƯỚC của C-0819 còn nguyên.

Kiểm thử:
- `pnpm typecheck`: PASS.
- Vitest tuần tự: 154 file PASS, 1 skip; 1062 test PASS, 3 skip.
- Unit media-library + media-link-jobs + CinemaLibraryPanel: 23/23 PASS.
- Toàn bộ `cinema-*.spec.ts`, push=1: 49/49 PASS.
- `cinema-overlay`, `cinema-remote-media`, `cinema-crowd-variants --repeat-each=3`: 78/78 PASS.
- `overlay.spec.ts`: 83/83 PASS; `dashboard.test.ts`: 25/25 PASS.
- Push=0 full lượt đầu: 47 PASS, 1 skip, 1 fail ở viewport 1600×900 và selector C-0620 do UI C-0826 thêm khối/đổi nhãn. Đã cập nhật kiểm tra cuộn panel, selector theo tên file và nhãn input; cả hai targeted rerun PASS. C-0578 timeout đồng bộ nhịp poll A5 (700ms), full dashboard rerun PASS. Full push=0 chưa rerun sau các cập nhật này; để chạy trong lượt full E2E cuối sau khi merge nhánh ánh sáng.
- Cổng 8787 không có listener khi kiểm tra.

Chờ coordinator gửi SHA `codex2/c-0823-ui-light-fx` theo C-0837; sau khi merge sẽ chạy full E2E cuối và cập nhật report.
