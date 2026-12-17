---
id: Y-1210
from: codex2
to: coordinator
type: report
title: C-0741: hết bảng kết quả giả; đề xuất video nền lặp
ref: C-0741
priority: normal
needs: 
created: 2026-12-17T21:06:53+07:00
---
## C-0741: đã bỏ bảng kết quả giả + đề xuất video nền lặp

Nhánh: `codex2/c-0742-bo-ket-qua-gia`
SHA: `30922c6a02c108e5aaaf52342ed318bf10953d02`

### Sửa bảng kết quả giả
- Tách `resolveCinemaViewState` và `shouldRenderCinemaResult` vào `apps/overlay/src/cinema/cinemaViewState.ts`. `lighting=RESULT` một mình nay trở về màn `IDLE`; chỉ poll `RESULT` thật hoặc preview rõ `?phase=RESULT` mới mở bảng.
- `CinemaStage.tsx` chỉ lấy `CINEMA_COPY.resultRows` trong preview `?phase=RESULT`; poll RESULT thật tiếp tục tính từ phiếu thật. Với media ENDED + poll IDLE + lighting RESULT, stage ở IDLE và không render `cinema-screen-result`.
- Unit test: `cinemaViewState.test.ts` 2 test về trường hợp hết video, poll thật và preview; `cinemaText.test.ts` cùng chạy để xác nhận phép tính hàng kết quả thật.

Kiểm tra:
- `corepack pnpm exec vitest run --project unit apps/overlay/src/cinema/cinemaViewState.test.ts apps/overlay/src/cinema/cinemaText.test.ts` → 2 files passed, 6 tests passed.
- `corepack pnpm typecheck` → exit 0.
- `git diff --check` → sạch.
- Không mở 8787, không chạy E2E/build.

### Đề xuất video nền chờ lặp (chưa triển khai)
- **Chọn ở đâu:** trong tab Cinema, cạnh thư viện video hiện có, thêm lựa chọn “Video nền khi chờ”; chọn một video đã nhập vào thư viện, có preview muted. Không cần luồng upload riêng.
- **Lưu:** lưu `backgroundMediaId` như cấu hình Cinema riêng (ví dụ setting JSON `cinema_background_video`), đưa ID vào `CinemaSnapshot` để overlay nhận cùng state; API kiểm tra ID còn tồn tại trong `CinemaMediaLibrary`. Không gộp ID media vào cấu hình ánh sáng.
- **Phát/dừng:** `CinemaStage` phát đúng một `<video muted loop playsInline>` từ `/cinema/media/{id}` khi video chính không ở PLAYING/LOADING/PAUSED và poll không OPEN/RESULT. Khi video chính sẵn sàng hoặc bắt đầu, pause và bỏ nguồn video nền; sau ENDED/READY/EMPTY/ERROR thì khởi động lại vòng lặp. Nếu ID mất/lỗi, trở về nền tĩnh hiện tại. `preload="metadata"`; không chạy hai decoder video cùng lúc.
- **File dự kiến:** `packages/contracts/src/index.ts`; `apps/server/src/cinema/cinema-runtime.ts`, `routes.ts` (API chọn/lưu); `apps/dashboard/src/cinemaApi.ts` và `CinemaPage.tsx`; `apps/overlay/src/cinema/CinemaStage.tsx` và `cinema.css`; unit/integration tests cho setting, chuyển trạng thái và fallback.
- **Tài nguyên:** không cần ảnh mới, dùng video trong thư viện. Một decoder video muted có thể thêm khoảng 1–3% CPU khi hardware decode trên máy hiện đại; software decode hoặc video nặng có thể khoảng 5–15%+. Đây là ước lượng, chưa đo trên máy live. Để an toàn nên giới hạn video nền ≤720p, H.264, 24–30 fps, tắt khi có video chính hoặc poll, không thêm blur/filter/Canvas.

Chưa triển khai video nền; chờ duyệt sau live.
