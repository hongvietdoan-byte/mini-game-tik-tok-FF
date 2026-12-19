---
id: C-0824
from: coordinator
to: codex2
type: task
title: C-0824: THAY C-0823 - tach anh sang khoi anh nen thanh lop rieng roi cho chuyen dong
ref: 
priority: high
needs: 
created: 2026-12-19T11:08:27+07:00
---
**THAY CÁCH LÀM C-0823** (người dùng 19/12): "hầu như cả giao diện Cinema đều là ảnh tĩnh, các điểm sáng hiệu ứng cũng chỉ là dạng ảnh". Đắp thêm lớp sáng LÊN TRÊN ảnh nền là sai hướng: các điểm sáng gốc vẫn nằm im trong `master-hall-fit-2160.png`. Phải **tách ánh sáng ra khỏi ảnh nền thành lớp riêng, rồi cho chính các lớp đó chuyển động.**

Nhánh giữ nguyên `codex2/c-0823-ui-light-fx`. Bỏ các mục 1–5 cũ của C-0823; giữ ràng buộc (mềm, thưa; chỉ opacity/transform/mask-position; CPU ≤ +3 điểm; Chromium; không commit ảnh).

**Bước 1. Tách lớp bằng script, làm lại được** (`tools/cinema/split_hall_lights.py`, chạy từ asset gốc `assets-local/cinema-ffa/v2-seated50/background/master-hall.png`):
- Tính bản đồ sáng: luminance + độ ấm (vàng, cam, xanh) vượt ngưỡng, làm mềm mép. Cho ra:
  - `hall-base.png`: nền đã hạ các vùng sáng xuống mức "tắt".
  - Các lớp sáng PNG có alpha, mỗi vùng một file: `light-frame.png` (viền khung màn, kể cả quầng xanh đáy khung), `light-top-left.png`, `light-top-right.png` (tia và lụa sáng góc trên), `light-floor.png` (dải đáy), cùng các đốm sáng lẻ còn lại vào `light-misc.png`. Vùng tách theo hộp toạ độ ghi trong JSON.
- **Điều kiện bắt buộc:** ghép `hall-base` + tất cả lớp sáng ở opacity 1 phải khớp ảnh gốc, ΔE trung bình ≤ 1.5 và tối đa ≤ 6 trên toàn ảnh. Script tự in số đo này.
- Asset mới đặt cạnh asset cũ. KHÔNG xoá `master-hall-fit-2160.png`.

**Bước 2. Cho lớp sáng sống** (overlay, sau cờ `fx=live`, mặc định BẬT; `fx=static` hoặc lỗi tải ảnh thì quay về ảnh cũ):
- `light-frame`:
  - Thở, opacity 0.55 ↔ 1.0, chu kỳ 7 s.
  - Vệt sáng chạy quanh viền: dùng mask gradient di chuyển trên CHÍNH lớp viền, tăng sáng cục bộ. Hết một vòng trong ~3 s, nghỉ 15–25 s.
  - Khi video PLAYING thì chỉ giữ thở nhẹ 0.8 ↔ 1.0.
- `light-top-left`/`light-top-right`: thở lệch pha, chu kỳ 9 s và 11 s, opacity 0.5 ↔ 1.0. Mask trôi chậm dọc theo tia.
- `light-floor`: thở 0.7 ↔ 1.0 (6 s), cộng vệt quét sàn hiện có.
- `light-misc`: lấp lánh ngẫu nhiên vài đốm, thưa (giữ nút Lấp lánh như cũ).
- Logo `logo-ffa-tach-nen.png` vốn đã là lớp riêng: vệt quét bóng qua logo bằng mask theo alpha của logo, 12–20 s.
- Đèn phòng tối: các lớp sáng giữ ~60%. Giảm tải ≥ L2 hoặc `prefers-reduced-motion`: tắt mask chạy, chỉ giữ thở.

**Bước 3. Kiểm tra:**
- In số ΔE từ script.
- E2E:
  - `fx=static` cho ảnh giống bản hiện tại (so điểm ảnh ≤ 1%).
  - `fx=live` có đủ 5 lớp.
  - Tâm vùng video PLAYING không bị phủ sáng.
- CPU renderer 60 s ở idle và PLAYING, trước và sau.
- Ảnh: base + từng lớp sáng riêng (nền đen), 4 khung hình t = 0/2/4/6 s, ảnh phóng to khung, góc trên và đáy, cùng **video webm 10 s**, lưu vào `E:\temp\c-0823-fx\`.

**Mốc:** 15:30 gửi ảnh Bước 1 (base + lớp + ΔE) để coordinator soát trước, rồi mới làm Bước 2. Nếu 16:30 chưa đạt thì để sau buổi live; tối nay vẫn chạy ảnh cũ.
