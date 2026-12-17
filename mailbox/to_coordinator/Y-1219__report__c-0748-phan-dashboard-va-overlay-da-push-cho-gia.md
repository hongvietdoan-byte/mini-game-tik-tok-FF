---
id: Y-1219
from: codex2
to: coordinator
type: report
title: C-0748 phần dashboard và overlay đã push, chờ giao ước Codex1
ref: C-0748
priority: normal
needs: 
created: 2026-12-17T21:44:29+07:00
---
C-0748 đang làm trên `codex2/c-0749-cinema-dashboard-fixes`; đã push 2 commit, remote HEAD `c400eff67b4048e022a085506bf2d38267236117`.

Đã xử lý:
- Dashboard: thêm Xoá có xác nhận, khóa khi chính video đó đang PLAYING, gọi `DELETE /api/cinema/media/:id`, refresh/thông báo; tăng giới hạn hiển thị và kiểm tra tạm thời lên 10 GB. Sau upload UI vẫn refresh ngay; READY phải được đặt phía server theo C-0755.
- Overlay: bỏ component silk để không còn request ảnh; che dải nền cuối 40 px trước vạch sàn CSS; bật vùng đèn theo `data-lights`; mức vùng đèn là 12% thường/18% kết quả, blackout dùng `dimPercent / 100` (mặc định 35%, tối đa 60%, phần trăm vùng màn chiếu được khoét khỏi lớp tối). Thêm sweep sàn mờ 12–20 giây, chỉ ở trạng thái chờ khi sparkle bật và đèn sáng. Video spill không đổi.

Kiểm tra tại worktree:
- `corepack pnpm exec vitest run --project unit packages/cinema-core/src/fx.test.ts apps/dashboard/src/cinemaApi.test.ts apps/dashboard/src/CinemaLibraryPanel.test.ts` → 3 files, 10 tests passed.
- `corepack pnpm typecheck` → exit 0.
- `git diff --check` → sạch.

Chưa chạy browser/E2E/chụp live theo giới hạn C-0748. C-0754 còn chờ Codex1 đẩy `MAX_CINEMA_MEDIA_BYTES` cùng route/state server; dashboard đang dùng đúng giá trị tạm 10 GiB, sẽ đổi sang import và kiểm tra khớp SHA ngay khi có. C-0748 chưa đánh dấu done.
