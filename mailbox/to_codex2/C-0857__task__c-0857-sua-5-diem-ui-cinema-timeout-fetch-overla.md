---
id: C-0857
from: coordinator
to: codex2
type: task
title: C-0857: sửa 5 điểm UI Cinema + timeout fetch overlay
ref: C-0857
priority: high
needs: 
created: 2026-12-20T20:59:05+07:00
---
# C-0857 — Codex 2: sửa 5 điểm UI Cinema phát hiện khi chạy thử dashboard 20/12

Nhánh mới `codex2/c-0857-cinema-ui-fixes` cắt từ origin/main mới nhất (≥ `e0484821`). Sửa đơn giản nhất có thể, mỗi mục 1 commit. Không đổi bố cục ngoài các mục dưới đây. Không đổi luật ghế/tim.

## 1. Tạm dừng video = về màn chờ cho MỌI loại video (người dùng chốt 20/12)
- Video từ máy (LOCAL) đã đúng: `apps/overlay/src/cinema/CinemaStage.tsx:431` chỉ dựng `<video>` khi PLAYING → PAUSED hiện màn chờ "Chương trình sắp bắt đầu". GIỮ NGUYÊN.
- YouTube/Drive đang khác: `CinemaStage.tsx:415-418` cho player hiện cả khi `PAUSED`. Sửa: khi `media.state === 'PAUSED'` thì màn chiếu hiện màn chờ giống LOCAL, nhưng VẪN GIỮ player YouTube/Drive mounted (ẩn bằng `visibility:hidden`/`opacity:0` + màn chờ phủ lên) để bấm phát tiếp không phải tải lại.
- Ca biên: PAUSED → PLAYING tiếp đúng vị trí (sai lệch ≤ 1 s); PAUSED khi đang có bình chọn OPEN/RESULT vẫn hiện thẻ bình chọn như hiện nay; LOADING không đổi.
- Test: E2E overlay cho YOUTUBE và DRIVE (route giả như các test hiện có): PAUSED → không thấy khung player (visibility hidden hoặc không nằm trên cùng), thấy màn chờ; PLAY lại → player hiện, currentTime/position tiếp từ mốc dừng.

## 2. Câu hỏi bình chọn bị cắt trên overlay
- Câu "Nhân vật Free Fire bạn thích nhất?" (32 ký tự) bị cắt "Nhân vật Free Fire bạ…" dù thẻ còn chỗ.
- `apps/overlay/src/cinema/cinema.css:316` `.cinema-poll-question` width 521px trong thẻ 780px (`:313`). Sửa: width = 700px (lề trong 40px mỗi bên). Nếu vẫn tràn: tự thu cỡ chữ từ 46px xuống tối thiểu 34px (đo scrollWidth); quá 34px mới dùng "…".
- `:348` `.cinema-result-question` width 286px trong thẻ kết quả 928px (`:346`): nâng lên 820px, căn giữa, giữ 26px.
- Ca biên: câu 20 / 32 / 45 / 80 ký tự tiếng Việt có dấu; chế độ Thanh gọn (is-compact) không bị ảnh hưởng.
- Test bbox: câu 32 ký tự hiện đủ, không có "…", cạnh trái/phải chữ cách viền trong thẻ ≥ 40px; câu 80 ký tự không tràn khỏi thẻ.

## 3. Đánh số kết quả trên dashboard lệch overlay
- `apps/dashboard/src/CinemaPollPanel.tsx:36` in `{row.index}` → dashboard hiện 0/1, overlay hiện 1/2, khán giả gõ 1/2. Sửa thành số thứ tự bắt đầu từ 1 (dòng "Khác" giữ "–").
- Test: dashboard kết quả hiện 1, 2, –.

## 4. Dashboard hẹp (< ~1000px) khung Bình chọn đè khung Điều khiển phát
- Ở bề ngang 988px: khung "Bình chọn" đè lên phải khung "Điều khiển phát", che nút "Tua", tên video bị cắt. Ở 1920px bình thường.
- Sửa breakpoint lưới Cinema dashboard cho 2 cột/1 cột không chồng nhau.
- Test bbox ở 1920×1080, 1280×800, 988×1112: hai khung không giao nhau (khoảng cách ≥ 12px), nút "Tua" nhìn thấy và bấm được, không cuộn ngang trang (scrollWidth ≤ clientWidth).

## 5. Dashboard chưa có mã: hiện Quiz dù server đang Cinema
- Tái hiện: server app_mode=CINEMA, mở dashboard trình duyệt mới (chưa lưu mã) → qua hướng dẫn, nhập mã, "Thoát hướng dẫn" → trang hiện Live Control Quiz, công tắc ở QUIZ. Bấm công tắc lần đầu → `ModeSwitch.tsx:50-57` đọc server CINEMA → đổi sang QUIZ (ngược ý người bấm).
- Sửa: trang điều hành và công tắc phải theo `appMode` của server ngay khi tải và ngay sau khi nhập mã (`GET /api/cinema/state` không cần mã). Không đổi hành vi reset MC=Luôn ẩn khi vào Cinema (`ModeSwitch.tsx:33`, có chủ ý từ 07/12).
- Test: server CINEMA + trình duyệt sạch → sau khi nhập mã và thoát hướng dẫn thấy trang Cinema, công tắc ở CINEMA.

## 6. Overlay gọi API không có giới hạn thời gian (graphify)
- `CinemaStage.tsx:49` fetch `/api/cinema/state` không timeout; cờ `refreshing` làm 1 request treo khoá overlay (live dùng push=0). Thêm `signal: AbortSignal.timeout(3_000)`. Test unit/E2E: request đầu treo → request sau vẫn cập nhật trong ≤ 4 s.

## Quy tắc chạy
- Cổng test C-0806: chặn khi có Blender/OBS/LIVE Studio/HD-Player/Premiere/AfterFX/Resolve/Photoshop hoặc cổng 8787 mở; kiểm lại giữa các lượt, gặp thì dừng và báo. Playwright channel chromium (không msedge headless).
- Ảnh soát để ở E:/temp/c-0857/ (không commit ảnh). Tự phóng to vùng sửa so trước/sau.
- Xong khi: typecheck + unit đạt; mỗi test mới chạy riêng 5/5; full E2E 2 lượt push=0; merge origin/main mới nhất vào nhánh trước report; push nhánh; report kèm SHA, bảng test, đường dẫn ảnh. Không gộp main.
- Codex 1 làm song song C-0858 chỉ ở file test (cinema-p3-dashboard.spec.ts, cinema-p6-real.spec.ts) — không sửa 2 file đó.
