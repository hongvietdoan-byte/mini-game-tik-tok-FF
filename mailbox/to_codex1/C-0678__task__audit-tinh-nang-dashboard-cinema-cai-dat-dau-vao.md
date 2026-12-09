---
id: C-0678
from: coordinator
to: codex1
type: task
title: Audit tính năng dashboard Cinema: cài đặt, đầu vào/ra, lỗi, chồng chéo
ref: C-0678
priority: high
needs: 
created: 2026-12-09T13:10:14+07:00
---
Việc mới (chỉ đọc code + viết tài liệu, KHÔNG sửa code), làm ngay trong lúc chờ bench đêm. Nhánh: tạo nhánh mới `codex1/c-0678-cinema-audit` từ origin/main. Chỉ commit 1 file `docs/audits/AUDIT-cinema-dashboard.md`.

Mục đích: người dùng yêu cầu kiểm kỹ mọi tính năng của trang Cinema trên dashboard trước khi dựng lại bố cục 16:9 chia tab. Mỗi kết luận phải dẫn `file:dòng`. Không đoán; chỗ nào chưa chắc thì ghi "CHƯA XÁC MINH".

Phạm vi (đọc cả UI lẫn server):
- Dashboard: `apps/dashboard/src/CinemaPage.tsx`, `CinemaPollPanel.tsx`, `CinemaMcPanel.tsx`, `CinemaLibraryPanel.tsx`, `load/*`, `ModeSwitch.tsx`, `cinemaApi.ts`, `api/client.ts`.
- Server: `apps/server/src/cinema/*` (cinema-runtime, routes, media-link-jobs, media-library, mock-like-load), phần Cinema trong `app.ts`, `load/*`.
- Overlay: `apps/overlay/src/cinema/*` (để biết đầu ra hiển thị ở đâu).

1) Bảng tính năng: mỗi tính năng 1 dòng. Danh sách tối thiểu:
   Quiz/Cinema mode switch; đo tải + bậc giảm tải (Tự động/L1/L2/L3); gắn link video; mở từ máy; hàng tải dở (Huỷ/Thử lại/Xoá); chọn video; Phát ngay; Tạm dừng; Video kế tiếp; Tua; Hẹn giờ phát; MC hiển thị (Tự động/Luôn hiện/Luôn ẩn); câu MC + Đọc giọng + Lưu mẫu + Gửi + hàng chờ + Huỷ; bình chọn (soạn, thời gian, Cho đổi ý, Khung lớn/Thanh gọn, Mở, Đóng ngay, Xoá/Câu mới, chặn mềm khi tải cao); đèn phòng (Tự động/Thủ công/Bật-Tắt đèn, độ tối, tốc độ chuyển, lấp lánh, ánh video hắt xuống ghế); nhạc nền (bật, âm lượng, chế độ phát, bài, trước/kế/tạm dừng); phương án khán giả A/B/C; nhịp đổi ghế (Lưu/Mặc định); Top 20 thả tim + Đặt lại buổi xem.
   Cột: Tính năng | Cài đặt riêng (có/không, lưu ở đâu, có giữ sau khởi động lại không) | Đầu vào (trường, giới hạn, kiểm tra hợp lệ ở UI và server) | Đầu ra (API/WS message, overlay thay đổi gì, MC/âm thanh) | Lỗi có thể xảy ra (mã lỗi server, UI báo gì, trường hợp không báo) | Dùng khi nào (trước live / trong live / hiếm).
2) Chồng chéo/xung đột giữa các tính năng: kiểm từng cặp, có dẫn code, kết luận AN TOÀN / CÓ VẤN ĐỀ / CHƯA XÁC MINH. Tối thiểu kiểm các cặp:
   - Phát ngay ↔ Hẹn giờ phát (lịch cũ còn hiệu lực không?); Video kế tiếp ↔ hẹn giờ; Tua khi đang hẹn giờ.
   - Bình chọn mở ↔ video đang phát (overlay hiển thị gì, khung lớn có che video?); đóng bình chọn ↔ đèn RESULT.
   - Nhạc nền ↔ video phát / bình chọn / MC nói (ai tắt ai, có tiếng chồng không?).
   - MC nói ↔ âm thanh video; MC "Luôn ẩn" mà có câu trong hàng chờ.
   - Đèn Thủ công ↔ đèn Tự động theo trạng thái phát.
   - Đổi chế độ Quiz/Cinema khi đang phát / đang mở bình chọn / đang tải link.
   - Bậc giảm tải L1–L3 ↔ bình chọn, thả tim, đổi ghế, nhạc/FX (tính năng nào bị tắt/giảm, UI có báo không).
   - Tải link nặng ↔ live (băng thông/CPU, giới hạn song song).
   - Đặt lại buổi xem ↔ nhịp đổi ghế ↔ Top tim.
   - Hai tab/hai người vận hành cùng bấm (revision/STALE_REVISION có chặn không).
   - Server khởi động lại giữa chừng: cái gì giữ, cái gì mất.
3) Đề xuất xếp tab: với mỗi tính năng ghi tab đề xuất (Luôn hiện / MC / Video / Không khí / Khán giả / Hệ thống) và lý do theo tần suất dùng. Nêu tính năng nào nên gộp, bỏ, hoặc cần thêm xác nhận (nút phá huỷ như Xoá, Đặt lại buổi xem).
4) Danh sách lỗi/thiếu sót tìm được, xếp mức: CHẶN NGHIỆM THU / NÊN SỬA / GHI NHẬN. Mỗi mục có `file:dòng` và cách tái hiện.

Report: hash commit + tóm tắt 10 dòng (số tính năng, số cặp CÓ VẤN ĐỀ, các mục CHẶN NGHIỆM THU). Không chạy bench/E2E cho việc này. Bench 20k đêm 10/12 giữ nguyên.
