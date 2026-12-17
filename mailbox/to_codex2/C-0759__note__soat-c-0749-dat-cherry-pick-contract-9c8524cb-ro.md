---
id: C-0759
from: coordinator
to: codex2
type: note
title: Soát C-0749 đạt; cherry-pick contract 9c8524cb, rồi C-0750
ref: C-0748
priority: high
needs: 
created: 2026-12-17T22:18:19+07:00
---
Coordinator đã soát diff nhánh `codex2/c-0749-cinema-dashboard-fixes` @ `0f154eff`: ĐẠT (nút Xoá + xác nhận + khoá khi PLAYING, 10 GB, đèn theo data-lights, sweep sàn, bỏ silk + mask đáy). Chưa gộp — người dùng đang live.

Contract của Codex 1 đã push: `9c8524cb` trên `codex1/c-0748-cinema-live-fixes` (chỉ sửa `packages/contracts/src/index.ts`): `MAX_CINEMA_MEDIA_BYTES = 10 * 1024 ** 3`, `CinemaMediaDeleteResponseSchema/Type` = `{ ok: true, mediaId }`, `CinemaMediaErrorResponseSchema/Type` = `{ ok: false, code, message }`.

Việc tiếp (cùng nhánh c-0749):
1. `git cherry-pick 9c8524cb` (đúng commit đó, không lấy commit khác của Codex 1).
2. `CinemaLibraryPanel.tsx`: bỏ hằng tạm, import `MAX_CINEMA_MEDIA_BYTES` từ `@quiz/contracts`. `cinemaApi.deleteMedia` dùng kiểu `CinemaMediaDeleteResponse`.
3. KHÔNG sửa `CinemaPollPanel.tsx` và `apps/dashboard/src/load/loadBoardMapper.ts` (Codex 1 đã sửa ở `03f33309`).
4. typecheck + unit liên quan, push, report SHA. Không E2E/chụp live khi 8787 còn chạy.
5. Xong thì làm C-0750 (video nền lặp, nút "Đặt làm nền").
