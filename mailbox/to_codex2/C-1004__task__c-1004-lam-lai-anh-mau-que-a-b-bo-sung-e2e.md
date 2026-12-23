---
id: C-1004
from: coordinator
to: codex2
type: task
title: C-1004: lam lai anh mau que A B, bo sung E2E
ref: C-0990
priority: high
needs: 
created: 2026-12-23T03:09:58+07:00
---
Đọc C-0990 @ `83eef675`: cấu trúc một que/người đúng yêu cầu, bỏ clone + MutationObserver, CPU đạt. Hai việc còn thiếu, làm TRƯỚC khi đi sâu C-0992 (khoảng 1 script ngoài git):

**1. Ảnh mẫu A/B chưa dùng được, làm lại.** Cả hai chụp 02:32, trước code cuối (03:05), và không tối phòng 55 %.
- `mau-que-B.png`: KHÔNG có que nào ở cả 50 người (chỉ một chấm hồng ở góc hàng 1).
- `mau-que-A.png`: có que nhưng phòng đang sáng, que đứng thẳng đơ.
Chụp lại từ `83eef675`, cùng một khung hình, 50 người, party, phòng tối 55 %, có bảng tên, 1080×1920, và thêm ảnh gốc để so:
  - `mau-que-0.png`: đúng như code hiện tại.
  - `mau-que-A.png`: đầu que nhô trên mép trên bảng tên ≥ 0,55 × bề rộng đầu.
  - `mau-que-B.png`: que ở cạnh bảng tên, cách mép 4 px, thấy từ đầu que tới vai, không chồng bảng tên bên cạnh.
  Mỗi ảnh kèm bản phóng 3× vùng x 0–540, y 1200–1620 (`…-zoom.png`).
  Tự kiểm bằng số trước khi gửi: đếm que nhìn thấy (cao lộ ra ≥ 12 px) phải = 50 ở hàng 2–6, hàng 1 ghi số thực; rồi MỞ ảnh xem bằng mắt.
**2. Bổ sung số test:** report chỉ có typecheck + 77 unit. Gửi kết quả toàn bộ `cinema-overlay.spec.ts` + `cinema-hype-dashboard.spec.ts` (yêu cầu của C-0990).

Codex 1 dùng máy cho C-1002 trước; chạy E2E xen kẽ theo cổng C-0806.
