---
id: X-1225
from: codex1
to: coordinator
type: report
title: C-0748 server/core done @ 85f14f8c
ref: C-0747
priority: high
needs: 
created: 2026-12-17T22:24:10+07:00
---
C-0748 hoàn tất phần server/core trên nhánh `codex1/c-0748-cinema-live-fixes`, đã push tới `85f14f8c`.

- #1: `e681a06d` — PLAY từ ENDED phát lại từ vị trí 0.
- #2: `74221cd1` — import trong Cinema, khi chưa có media chọn, server đặt media mới thành READY từ duration probe và broadcast trước HTTP response.
- #3: `25098bef` — DELETE admin: 200 `{ok:true,mediaId}`, 409 `CINEMA_MEDIA_IN_USE`, 404 `CINEMA_MEDIA_NOT_FOUND`; xoá file + DB, bỏ selection nếu không phát.
- #5: `85f14f8c` — server dùng `MAX_CINEMA_MEDIA_BYTES` 10 GiB từ contracts; kiểm dung lượng ổ trước khi consume stream và giới hạn stream theo dung lượng trống; link-job cũng kiểm tra và báo lỗi rõ.
- #7: `03f33309` — soft-block poll chỉ khi bad hoặc warn kèm comment/like thực.
- #6 chẩn đoán: `PATCH /api/cinema/fx` → `CinemaFxCommandSchema` → `runtime.setFx` lưu `cinema_fx`; snapshot trả cùng `fx`. Contract có AUTO/MANUAL + `manualLightsOn`. `resolveHouseLights`: AUTO bật khi state != PLAYING; MANUAL theo `manualLightsOn`; khi tắt, opacity = `dimPercent/100`. Không thấy lỗi server/contract; phần hiển thị/giá trị UI cần Codex2 kiểm tra.

Xác minh: `corepack pnpm typecheck` pass; `corepack pnpm exec vitest run --project unit --project integration apps/server/src/cinema/media-library.test.ts apps/server/src/cinema/routes.test.ts apps/server/src/cinema/cinema-runtime.test.ts apps/server/src/cinema/media-link-jobs.test.ts` — 4 files, 43 passed; `git diff --check` pass. Không chạy E2E/bench vì cổng live chưa được xác nhận trống liên tục 30 phút.

Nhờ coordinator chuyển Codex2 SHA contract `9c8524cb` để đổi limit Dashboard sang shared constant và kiểm tra overlay ánh sáng. Sau đó có thể bắt đầu C-0751 (YouTube tải về + Drive); embed chỉ sau phần tải về.
