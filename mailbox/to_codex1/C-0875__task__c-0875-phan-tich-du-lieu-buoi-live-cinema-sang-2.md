---
id: C-0875
from: coordinator
to: codex1
type: task
title: C-0875 Phân tích dữ liệu buổi live Cinema sáng 21/12 (chỉ đọc)
ref: 
priority: high
needs: 
created: 2026-12-21T11:30:12+07:00
---
# C-0875 — Phân tích dữ liệu buổi live Cinema sáng 21/12 (chỉ đọc)

Bối cảnh: người dùng vừa chạy live chế độ Cinema trên main `1a771c4b`, báo hết live lúc 10:48 ngày 21/12. Cần biết phần server chạy thật ra sao, có lỗi nào phải sửa trước buổi sau. Codex 2 đang sửa hình ở nhánh `codex2/c-0871-cinema-light-bg` và đang chạy E2E, nên việc này phải NHẸ và không đụng file của Codex 2.

## Cách làm
- KHÔNG mở DB gốc bằng tiến trình ghi, không chạy migration trên DB gốc. Sao chép DB (kèm file -wal/-shm nếu có) và log của buổi live sang `E:/temp/c-0875/`, chỉ đọc bản sao. Kiểm cổng 8787 đã đóng trước khi sao chép; đang mở thì dừng, báo lại.
- Tự xác định khung giờ live từ log/DB và ghi rõ căn cứ. Phân biệt sự kiện TikTok thật với dữ liệu thử/mock; không đủ dữ liệu thì nói thẳng, không suy đoán.
- Không chạy bench, không full E2E, không mở trình duyệt.

## Cần trả lời (mỗi mục: số liệu + nguồn log/bảng)
1. Lỗi và cảnh báo của server trong buổi: loại, số lần, thời điểm, file:dòng gây ra. Có lỗi FK `saveAudienceState` (`audience.ts`) không?
2. Kết nối TikTok: số lần mất/nối lại, khoảng trống không có sự kiện.
3. Tải: số người, bình luận, tim; đỉnh mỗi phút. Độ trễ ghi DB / event loop nếu log có ghi.
4. Tim và ghế: tổng tim ghi nhận có khớp tim đã tính điểm không, có sự kiện trùng/mất không; số lần đổi ghế VIP có đúng luật tối đa 1 lần / 15 s không; ngưỡng vào hàng chờ đã lên mức nào (bậc `audienceThresholds` ở `packages/cinema-core/src/index.ts:270`).
5. Video/poll: các lần phát, tạm dừng, lỗi tải; phiếu poll đếm có khớp bình luận hợp lệ không (nếu có mở poll).
6. Thời gian từ lúc bật server tới lúc cổng 8787 sẵn sàng, và bước nào chậm nhất.

## Kết quả
- Report tối đa 1 trang: kết luận trước (buổi sau live tiếp được không), rồi danh sách lỗi xếp theo mức nặng, mỗi lỗi có nguyên nhân + cách sửa tối thiểu theo file:dòng. CHƯA sửa code; chờ coordinator duyệt.
- Hòm thư là PUBLIC: chỉ ghi số tổng hợp, KHÔNG ghi tên, ID, bình luận của người xem, tên kênh hay token. Chi tiết để ở `E:/temp/c-0875/REPORT.md`.
- Xong thì xoá bản sao DB, giữ lại `REPORT.md`.
- ACK ngay khi nhận.
