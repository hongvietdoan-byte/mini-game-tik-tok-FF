---
id: C-0823
from: coordinator
to: codex2
type: task
title: C-0823: hieu ung anh sang giao dien Cinema that (khung tho, vet chay vien, logo, tia, day) - sau C-0819
ref: 
priority: high
needs: 
created: 2026-12-19T11:06:44+07:00
---
**Feedback của người dùng (17/12, nhắc lại ngày 19/12):** trên giao diện Cinema "chưa thấy có hiệu ứng ánh sáng thật, đều đang ở dạng ảnh". Đây là ánh sáng của GIAO DIỆN (khung màn chiếu, logo, tia sáng, dải sáng đáy), KHÔNG phải đèn phòng.

Gốc (coordinator đã soi):
- Tất cả vệt sáng vàng (khung màn, tia góc trên, logo) đều nằm sẵn trong ảnh nền.
- `CinemaFxLayer` chỉ có glint, vệt quét khung/logo và vệt quét sàn. Glint và vệt quét khung/logo chỉ chạy khi `sparkleEnabled` (mặc định false, `contracts/index.ts:1261`) VÀ đèn bật.
- Opacity vệt quét chỉ 0.25 (`cinema.css:396-397`), nên gần như không thấy.

**Làm sau C-0819, trước UI tách nền** (phần đó đang chờ contract C-0820). Nhánh `codex2/c-0823-ui-light-fx` từ origin/main. Hạn 16:30; trễ thì để sau buổi live.

Ràng buộc: hiệu ứng mềm, thưa, tự nhiên, không chạy liên tục gây khó chịu. Chỉ animate `opacity`/`transform` trên lớp đã làm mờ sẵn; KHÔNG animate `filter`/`blur`/`box-shadow`. Không đụng bố cục và bbox.

1. **Khung màn chiếu "thở":** thêm lớp sáng viền vàng-cam ôm khung video 1024×576 tại (28,352), phía ngoài, dày ~24 px, đã làm mờ sẵn. Opacity dao động 0.35 ↔ 0.75 theo chu kỳ 7 s, ease-in-out. Khi video PLAYING thì giảm biên độ còn 0.3 ↔ 0.45 để không làm phân tâm người xem.
2. **Vệt sáng chạy quanh khung:** một đốm sáng dài ~180 px chạy theo viền khung (chạy hết chu vi trong ~3 s), cách nhau 15–25 s ngẫu nhiên. Opacity đỉnh 0.6.
3. **Logo AWARDS:** vệt quét chéo hiện có, nâng opacity đỉnh lên 0.5, nhịp 12–20 s.
4. **Tia sáng góc trên:** 2 lớp tia sáng mờ (trái và phải, phủ lên vùng tia trong ảnh nền) trôi và đổi opacity rất chậm (0.0 ↔ 0.35, chu kỳ 9–11 s, lệch pha nhau).
5. **Dải sáng đáy** (`.cinema-floor-line`): thêm nhịp thở 0.7 ↔ 1.0, chu kỳ 6 s. Giữ vệt quét sàn hiện có.
6. **Bật mặc định:** các mục 1–5 chạy mặc định, KHÔNG phụ thuộc `sparkleEnabled`. Glint lấp lánh vẫn theo nút Lấp lánh. Khi tắt đèn (tối phòng) thì hiệu ứng giữ khoảng 40%. Khi bậc giảm tải ≥ L2 (nếu overlay đọc được) hoặc `prefers-reduced-motion` thì tắt mục 2 và 4.
7. **Hai lỗi viền sáng đáy cũ (17/12):** kiểm lại sau C-0749 (đã bỏ silk + mask 40 px). Chụp phóng to vùng y 1650–1920 để xác nhận còn đúng 1 dải sáng liền, không đứt, không có dải thừa.

Test và kiểm tra:
- Unit cho lịch nhịp (rng cố định).
- E2E: các phần tử FX có mặt khi `sparkleEnabled=false`; vùng video PLAYING không bị phủ sáng (so màu tâm video trước và sau ≤ 2%).
- Perf: chạy trang program 60 s ở idle và PLAYING; ghi CPU của tiến trình renderer trước và sau, mức tăng phải ≤ 3 điểm %.
- Ảnh: 4 khung hình ở t = 0 / 2 / 4 / 6 s (idle) + 1 ảnh PLAYING + ảnh phóng to vùng khung, logo, đáy, lưu vào `E:\temp\c-0823-fx\`. Không commit ảnh.
- Nếu ghi được video ngắn 10 s (webm) thì càng tốt, để người dùng xem chuyển động.

Luật cổng C-0806, dùng Chromium. Push xong report SHA kèm số đo CPU.
