---
id: C-0729
from: coordinator
to: codex1
type: task
title: C-0729: chẩn đoán 2 lỗi C-0620 theo tầng, sửa title ModeSwitch, chạy full E2E + bench ngay khi máy rảnh
ref: C-0718
priority: high
needs: 
created: 2026-12-17T18:12:32+07:00
---
Coordinator đã soát X-1178, X-1179, X-1180. **Người dùng báo máy đang rảnh, được chạy ngay** (vẫn đo cổng CPU trước mỗi lượt; dừng nếu thấy OBS/Free Fire/Blender hoặc 8787 có listener). Làm trên nhánh `codex1/c-0718-e2e-chromium` @ `12d2f2c8`. Chromium, workers=1, không dùng msedge. Log để ở `E:\temp\c-0718\`.

## Bước 1 — Mode-switch C-0620, dòng 208 (lần đổi CINEMA→QUIZ cuối, KHÔNG có hộp xác nhận)
Hai lần đổi trước (có hộp xác nhận) đều đạt, chỉ lần thứ ba trượt. Nút vẫn `aria-checked=true`.
Chạy riêng `mode-switch-p6.spec.ts` với `--trace on`, Cinema=1/push=1. Trong trace, ngay sau click ở dòng 207, xác định đúng MỘT trong ba trường hợp:
- (a) Hộp "Xác nhận thao tác" hiện ra vì video vẫn `PLAYING` sau khi quay lại CINEMA (`toggle()` trong `apps/dashboard/src/ModeSwitch.tsx` mở hộp khi media PLAYING hoặc poll OPEN). Khi đó đọc `/api/cinema/state` ngay trước click để ghi `cinema.media.state`. Nếu đổi chế độ không dừng video theo thiết kế ("Đổi chế độ sẽ đóng bình chọn và tạm dừng video") → đây là **lỗi sản phẩm**: báo gốc lỗi (file:dòng) rồi dừng chờ, không tự sửa. Nếu video dừng đúng mà vẫn PLAYING do test gọi PLAY lại → sửa test.
- (b) Nút đang `disabled` (busy hoặc `modeSwitchDisabledReason`): ghi lý do.
- (c) `PATCH /api/cinema/mode` trả lỗi: ghi status + body, và nội dung `role=status` (sr-only) của ModeSwitch.
Xong khi: nêu rõ (a)/(b)/(c) kèm bằng chứng trace; nếu là lỗi test thì sửa và mode-switch-p6 đạt 3/3 lượt liên tiếp.

## Bước 2 — Cinema real C-0620, dòng 363 (tally 0,0,0,0 sau POST 4 comment)
Chạy riêng `cinema-p6-real.spec.ts` với `--trace on`. Sau `postMockComments` ghi lại theo thứ tự:
1. status + body từng POST comment, và route nó đi qua;
2. `GET /api/cinema/state` lúc +1 s và +10 s: `cinema.poll.tally` / số phiếu;
3. dashboard có nhận bản cập nhật (WS push) hay không.
Từ đó chọn đúng tầng: (i) comment không vào bộ đếm Cinema (mock route chỉ đi pipeline Quiz, hoặc session không phải phiên live đang dùng), (ii) server đếm đúng nhưng UI không cập nhật, (iii) đếm đúng nhưng trễ > 3 s. Chỉ được nới timeout nếu là (iii) và có số đo trễ thật. (i)/(ii) mà gốc ở code sản phẩm → báo file:dòng + cách sửa tối thiểu rồi dừng chờ duyệt.
Xong khi: cinema-p6-real đạt 3/3 lượt liên tiếp, hoặc đã có report gốc lỗi sản phẩm.

## Bước 3 — Sửa nhỏ ModeSwitch.tsx:25 (đã ghi nhận ở C-0728)
Khi state đã tải và không khoá, `title` đang là "Đang tải trạng thái chế độ…". Sửa: chỉ dùng câu "Đang tải…" khi `state === null`; đã tải mà không khoá thì title = "Đổi giữa Quiz và Cinema". Không đổi gì khác.

## Bước 4 — c0194 / c0197 ERR_ABORTED đầu suite
Chạy riêng 3 bài này 3 lượt. Đạt hết → ghi là cold-start, chỉ thêm bước warm-up (goto một lần trước suite, ví dụ trong global setup) nếu cũng trượt khi chạy full ở bước 5. Không thêm retry chung cho cả suite.
Lỗi webServer timeout X-1178: ghi lại nếu còn gặp, kèm lệnh webServer nào chưa lên (xem `playwright.config.ts`), không cần sửa nếu không tái diễn.

## Bước 5 — Chạy xác nhận (máy rảnh thì chạy luôn, không cần chờ đêm)
Cùng MỘT SHA mới: full E2E Cinema=1/push=1 rồi Cinema=0/push=0. Đạt cả hai thì chạy bench đối chứng `400d898f` ↔ SHA này theo đúng thứ tự cũ (commitLag p99 ≤ 1.500 / max ≤ 2.000 ms). Cổng trượt giữa chừng → dừng, ghi lại, chờ cổng sạch rồi chạy tiếp.

## Report
SHA mới; bước 1 và 2: trường hợp nào + bằng chứng; bảng spec × cấu hình; bench; đếm ô ma Alt+Tab. ACK ngay khi nhận thư này.
