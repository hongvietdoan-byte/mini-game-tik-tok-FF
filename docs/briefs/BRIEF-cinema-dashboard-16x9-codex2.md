# BRIEF — Dashboard Cinema vừa màn 16:9, chia tab (Codex 2, C-0683)

Người dùng duyệt 09/12/2026: trang Cinema trên dashboard phải dùng được trên màn máy tính 16:9 **không cuộn trang**, các nhóm tính năng chia tab theo tần suất dùng, kèm các bổ sung từ kiểm toán C-0678 (`origin/codex1/c-0678-cinema-audit:docs/audits/AUDIT-cinema-dashboard.md`).

Hiện tại: ở 1920×1080 trang cao 2.573 px, phải cuộn mới tới MC, bình chọn, đèn, nhạc.

## 0. Nhánh và thứ tự

- Làm SAU khi xong C-0681/C-0682. Tạo nhánh `codex2/c-0683-dashboard-tabs` từ `codex2/c-0620-p6` (đã chứa P4/P6), merge `origin/main` mới nhất trước khi bắt đầu và trước khi report.
- Gộp vào main sau P6. Không sửa server trừ khi mục 4 ghi rõ.
- Không commit ảnh. Ảnh chụp để `E:/temp/c-0683/`.

## 1. Mẫu chuẩn (golden)

Thư mục ngoài git: `assets-local/review/cinema-dash-16x9/` ở checkout chính.

- `1-mc.png`, `2-video.png`, `3-khong-khi.png`, `4-khan-gia.png`, `5-he-thong.png`: ảnh 1920×1080 dựng từ chính dashboard thật (`?mock=1&cinema=1&p3=2`), chỉ sắp lại khung. `before.png`: bản hiện tại để so.
- `layout-1920x1080.json`: bbox các vùng chính (x, y, w, h), dung sai 8 px.
- `compose-mock.mjs`: script dựng mẫu (CSS + cách di chuyển khung), đọc để biết khung nào vào đâu.

Mẫu là bố cục, không phải thiết kế mới: giữ nguyên style card, màu, font, nút hiện có (cinema.css, cinemaP3.css). Hai chỗ mẫu chưa đúng, bản thật phải làm đúng: tab Không khí có đủ đèn + nhạc (mẫu trống vì chế độ mock ẩn); tab Video cuộn bên trong tab để thấy Hẹn giờ.

## 2. Bố cục 1920×1080 (số đo bắt buộc)

Dưới topbar 72 px + thanh điều hướng hiện có. Lưới 3 cột, khoảng cách 16 px, lề trái/phải 16 px, đỉnh lưới y = 102, đáy ≤ 1064.

| Vùng | bbox [x, y, w, h] | Nội dung |
|---|---|---|
| Cột trái `colLive` (luôn hiện) | [16, 102, 786, 952] | Thẻ ĐIỀU KHIỂN PHÁT [16,102,786,~623]: tên video, preview 16:9 tối đa 744×419, Phát ngay / Tạm dừng / Video kế tiếp, thanh tua. Dưới: bảng Đo tải [16, 739, 786, 316] (6 số + bậc giảm tải + lời khuyên), co giãn chiếm phần còn lại. |
| Cột giữa `pollCard` (luôn hiện) | [818, 102, 470, 952] | Toàn bộ panel Bình chọn (soạn / đang mở + Đóng ngay / kết quả). Nội dung dài thì cuộn trong card. |
| Cột phải `colTabs` | [1304, 102, 600, 952] | Thanh tab [1304, 102, 600, 54] + vùng nội dung tab [1304, 170, 600, 884], vùng này tự cuộn (overflow:auto), trang không cuộn. |

Yêu cầu: `document.documentElement.scrollHeight ≤ 1080` và `scrollWidth ≤ 1920` ở mọi tab. Cột trái có ưu tiên co (`minmax(0,1fr)`), cột giữa 470 px, cột phải 600 px.

1600×900: cùng 3 cột (giữa 400 px, phải 520 px, trái co), preview co theo, vẫn không cuộn trang; bảng Đo tải được phép thu về hàng 6 số (ẩn biểu đồ nhỏ) nếu thiếu chỗ. Dưới 1600 px rộng: cho phép xếp 2 cột và cuộn trang (không cần tối ưu).

## 3. Tab (cột phải)

5 tab, thứ tự cố định; mặc định MC; nhớ tab đang chọn trong `localStorage` (`quiz.cinemaTab`). Dùng `role="tablist"/"tab"/"tabpanel"`, `aria-selected`, phím ←/→ chuyển tab. Kiểu nút như segmented hiện có (nút đang chọn nền vàng #e2bd63, chữ tối), chữ ≥ 15 px, cao ≥ 42 px.

| Tab | Nội dung | Ghi chú |
|---|---|---|
| MC | Panel MC hiện có: Hiển thị (Tự động/Luôn hiện/Luôn ẩn), câu MC, Đọc giọng, Lưu mẫu, Gửi, câu mẫu, hàng chờ. | Tooltip Luôn ẩn: "Ẩn hình MC, vẫn đọc giọng" (C-0681). |
| Video | Thư viện: gắn link, mở từ máy, đang tải (Huỷ/Thử lại), danh sách video. Hẹn giờ phát + **nút Huỷ lịch** (mục 4). | Tab có huy hiệu số lượt đang tải khi > 0. |
| Không khí | Đèn phòng & hiệu ứng, Nhạc nền (ghi rõ "chỉ phát lúc chờ"). | |
| Khán giả | **Phương án khán giả A/B/C** (mục 4), Nhịp đổi ghế (Lưu/Mặc định), Top 20 thả tim, vùng nguy hiểm "Đặt lại buổi xem" (mục 4). | |
| Hệ thống | Trạng thái kết nối WS/server (đã có dữ liệu), danh sách lượt tải link đang chạy + cảnh báo khi đang live (mục 4), ghi chú những gì mất khi server khởi động lại (từ audit mục 2 dòng Restart). | |

Chuyển tab không được unmount trạng thái đang soạn (nội dung câu MC, link đang nhập, poll nháp): giữ component mount và ẩn bằng `hidden`, hoặc nâng state lên.

## 4. Bổ sung theo kiểm toán C-0678 (người dùng đã duyệt)

1. **Huỷ lịch**: khi media đang ở trạng thái hẹn giờ (startsAt tương lai) hiện nút "Huỷ lịch" cạnh Hẹn giờ và cạnh nút Phát (cột trái, chỉ khi có lịch). Huỷ = gửi PAUSE tại vị trí hiện tại (không cần API mới). "Phát ngay" khi đang có lịch: cho bấm, hỏi xác nhận "Bỏ lịch HH:MM và phát ngay?" rồi gửi PLAY không startsAt.
2. **Tua / Video kế tiếp khi đang có lịch**: hỏi xác nhận "Thao tác này sẽ huỷ lịch phát HH:MM. Tiếp tục?" (audit mục 8, cinema-runtime.ts:288-291 đặt startsAt=now).
3. **Phương án khán giả A/B/C**: segmented 3 lựa chọn gọi `PATCH /crowd` sẵn có (cinemaApi.ts:183-186, routes.ts:235-242), kèm mô tả ngắn mỗi phương án lấy từ text hiện có; dùng expectedRevision như các lệnh khác.
4. **Xác nhận nút phá huỷ**: "Đặt lại buổi xem" (nêu rõ: xoá tim + ghế, giữ nhịp đổi ghế), "Xoá" bình chọn, đổi chế độ Quiz/Cinema khi đang phát hoặc đang mở bình chọn (nêu: sẽ đóng bình chọn, tạm dừng video). Hộp xác nhận dùng chung một component, nút huỷ là mặc định focus.
5. **Tải link khi đang live**: nếu chế độ CINEMA và media PLAYING hoặc bình chọn OPEN, khi bấm "Thêm link" hiện cảnh báo "Đang live — tải file lớn có thể làm giật stream. Vẫn tải?" và ở tab Hệ thống hiện dòng cảnh báo khi có lượt tải đang chạy. Không chặn cứng, không sửa server.

## 5. Ca biên phải chụp và test

Ca: (a) chưa có video, poll IDLE; (b) đang phát, poll OPEN 6 lựa chọn tên 30 ký tự; (c) poll RESULT; (d) có lịch hẹn giờ; (e) 2 lượt tải đang chạy; (f) bảng Đo tải L2 cảnh báo đỏ; (g) hàng chờ MC 5/5.

Test E2E mới `tests/e2e/cinema-dashboard-16x9.spec.ts` (dùng `?mock=1&cinema=1&p3=N` như cinema-p3-dashboard.spec.ts):
- Ở 1920×1080, mỗi tab: scrollHeight ≤ 1080, scrollWidth ≤ 1920; bbox `colLive`, `pollCard`, `colTabs`, `tabBar`, `tabPanel`, `preview`, `loadBoard` khớp `layout-1920x1080.json` ±8 px (sao fixture JSON vào `tests/e2e/fixtures/cinema-dash-16x9-layout.json`, được commit JSON, không commit ảnh).
- Ở 1600×900: scrollHeight ≤ 900, 3 cột không chồng nhau, preview nằm trọn trong cột trái.
- Không phần tử tương tác nào bị che (elementFromPoint ở tâm mỗi nút hiển thị trả về chính nó) ở cả hai khổ.
- Chuyển tab giữ nội dung đang gõ ở ô câu MC và ô link.
- Phím ←/→ đổi tab; tab nhớ sau reload.
- Các hộp xác nhận mục 4 xuất hiện và Huỷ thì không gửi request.
- Test bbox/scroll phải TRƯỢT trên HEAD trước sửa (ghi số đo) và ĐẠT sau sửa.

Sửa các test bbox cũ (cinema-p3-dashboard.spec.ts, p3-ui-layout.json) cho khớp bố cục mới, ghi rõ trong report test nào đổi và vì sao.

## 6. Kiểm tra trước khi report

- tsc, unit dashboard, spec mới + cinema-p3-dashboard + cinema-p6-real.
- Full E2E **2 lượt** (cờ Cinema 1, push 1), không chạy chồng bench Codex 1 (xem heartbeat), ban ngày CPU nền cao thì ghi NOISY.
- Ảnh 1920×1080 mỗi tab + ca (b)(d)(f) và ảnh 1600×900 tab MC + Video, kèm crop phóng to thanh tab và vùng nút Phát, lưu `E:/temp/c-0683/`. Tự phóng to soát chữ không chạm viền, không chồng nhau trước khi report.
- Report: hash từng commit, số đo trước/sau, đường dẫn ảnh, danh sách test đã đổi.
