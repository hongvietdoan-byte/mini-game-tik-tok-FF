---
id: C-0747
from: coordinator
to: codex1
type: task
title: C-0748: 7 lỗi live Cinema - phần server/core (PLAY sau ENDED, xoá video, 10 GB, Phòng đang đông, đèn)
ref: 
priority: high
needs: 
created: 2026-12-17T21:08:16+07:00
---
Người dùng live Cinema tối 17/12 và báo 7 lỗi (ảnh `E:\temp\c-0748\5.png…11.webp`). **Đang live: code trong worktree riêng từ origin/main, unit + typecheck được; E2E/bench chỉ khi 8787 trống ≥30 phút.** Nhánh mới `codex1/c-0748-cinema-live-fixes`. Commit riêng từng lỗi. Phần UI dashboard thư viện (lỗi 2, 3 phía giao diện) là của Codex 2 (C-0749) — bạn làm phía server + core, thống nhất API với Codex 2 qua coordinator.

## Lỗi 1 — Video phát xong bấm "Phát ngay" báo "Lệnh không phù hợp với trạng thái video hiện tại"
Gốc: `packages/cinema-core/src/index.ts:62–63` PLAY chỉ nhận READY/PAUSED/PLAYING, không nhận ENDED; server trả CINEMA_MEDIA_TRANSITION_INVALID (`cinema-runtime.ts:334`). Sửa: PLAY từ ENDED = phát lại từ đầu (positionMs 0). Unit test core + runtime.

## Lỗi 2 — Video mới tải lên hiện "Đang chọn" nhưng phải bấm lại mới phát được (phía server)
Tìm vì sao: sau import, media được đánh dấu selected nhưng state chưa SELECT/LOAD (status EMPTY/LOADING?) nên PLAY bị từ chối. Báo file:dòng; sửa để media vừa tải xong và đang được chọn thì sẵn sàng phát (READY) mà không cần bấm lại. Phối hợp Codex 2 nếu gốc ở dashboard.

## Lỗi 3 — Không xoá được video trong thư viện (phía server)
Chưa có route xoá. Thêm `DELETE /api/cinema/media/:id` (admin): không cho xoá video đang PLAYING (trả 409 có message tiếng Việt); xoá file trên đĩa + bản ghi; nếu đang chọn mà không phát thì bỏ chọn. Unit/integration test.

## Lỗi 5 — Giới hạn 2 GB
`apps/server/src/cinema/media-library.ts:13` + `apps/dashboard/src/CinemaLibraryPanel.tsx:20` (dòng dashboard để Codex 2 đổi chữ, bạn đổi hằng số dùng chung nếu tách ra contracts). Nâng lên **10 GB**; trước khi nhận file kiểm dung lượng trống ổ chứa media, thiếu thì từ chối rõ ràng. Upload phải stream ra đĩa (xác nhận không đọc cả file vào RAM).

## Lỗi 7 — Không chạy gì vẫn hiện "Phòng đang đông" khi mở bình chọn
Ảnh: 0 bình luận/giây, 0 tim, event-loop p99 56–77 ms → mức "L0 · CẢNH BÁO SỚM". Gốc: `apps/dashboard/src/load/loadBoardMapper.ts:23` warn khi eventLoopP99 ≥ L1 × EARLY_WARNING_RATIO; `CinemaPollPanel.tsx:233` bật hộp khi level !== 'ok'. Sửa: hộp "Phòng đang đông" chỉ hiện khi level 'bad' HOẶC (warn VÀ có tải thật: bình luận/giây hoặc tim/giây > 0 đáng kể). Event-loop 77 ms lúc rảnh trên máy này là bình thường. Unit test mapper. (File dashboard này nhỏ, bạn làm luôn; báo Codex 2 để tránh sửa chồng.)

## Lỗi 6 — Chế độ đèn không có tác dụng
Ảnh 9.webp: Đèn phòng Tự động/Thủ công/Tắt đèn, Độ tối 10 %, Lấp lánh nhẹ. Chỉ chẩn đoán phía server/contract: lệnh đèn có tới state `cinema.fx` không, overlay đọc `resolveHouseLights` (packages/cinema-core/src/fx.ts) ra giá trị gì cho từng chế độ. Phía hiển thị overlay do Codex 2 (cùng việc ánh sáng C-0741). Báo kết luận.

Report: SHA, mỗi lỗi gốc + sửa + test. Không gộp main.
