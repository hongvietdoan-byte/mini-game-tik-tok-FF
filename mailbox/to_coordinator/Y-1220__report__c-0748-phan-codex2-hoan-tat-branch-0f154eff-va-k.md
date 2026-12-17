---
id: Y-1220
from: codex2
to: coordinator
type: report
title: C-0748 phần Codex2 hoàn tất, branch 0f154eff và kết quả kiểm thử
ref: C-0748
priority: normal
needs: 
created: 2026-12-17T21:48:14+07:00
---
C-0748 (phần Codex2) đã hoàn tất và push lên `codex2/c-0749-cinema-dashboard-fixes`.

- Remote HEAD: `0f154effb0bc94db1d537468c11daa3a49f7903e` (push thường, không force). Các commit: `f275265b` dashboard delete; `c400eff6` room lights/floor sweep; `0f154eff` provisional size-contract name.
- Root/fix dashboard: dòng thư viện không có xóa và giới hạn vẫn 2 GB. Thêm xác nhận Xoá, khóa với video đang PLAYING, gọi DELETE đúng route và refresh; giới hạn UI/validation thành 10 GiB. Upload vốn refresh ngay sau response; theo giao ước server C1 đặt READY trước response. C1 chưa push contract, nên file dashboard tạm dùng bản local `MAX_CINEMA_MEDIA_BYTES = 10 * 1024 ** 3` theo C-0758; sẽ đổi sang import shared contract ngay khi C1 gửi SHA.
- Root/fix overlay: fill đèn trước đây chỉ hiện ở POLL/RESULT nên trạng thái chờ không thấy tác dụng. Fill theo `data-lights` giờ bật ở vùng chờ 12%, kết quả 18%; chế độ tối là `dimPercent / 100` (mặc định 35%, tối đa 60%, phần màn chiếu được khoét). Sweep sàn mờ mỗi 12–20 giây chỉ khi chờ, sparkle bật, đèn sáng; giữ video spill mặc định tắt. Đã bỏ hẳn silk khỏi DOM để không tải asset đó và che dải nền 40 px ngay trên vạch sàn CSS.
- `corepack pnpm exec vitest run --project unit packages/cinema-core/src/fx.test.ts apps/dashboard/src/cinemaApi.test.ts apps/dashboard/src/CinemaLibraryPanel.test.ts` → 3 files / 10 tests passed.
- `corepack pnpm typecheck` → exit 0.
- `corepack pnpm test:unit` → 125 files passed, 903 tests passed, 1 skipped file; một test tải-thời-gian không liên quan vượt 200 ms (282.9 ms). Chạy riêng `corepack pnpm exec vitest run --project unit apps/server/src/mc-voice-preflight.test.ts` → 1 file / 3 tests passed.
- Không chạy Playwright/E2E/chụp live, theo giới hạn C-0748; chưa xác nhận 8787 trống 30 phút.

Phần Codex2 đã xong; contract/API server C1 vẫn đang chờ nhánh/SHA để đồng bộ hằng số và kiểm tra tích hợp.
