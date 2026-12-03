---
id: C-0521
from: coordinator
to: codex2
type: task
title: C-0521: người dùng duyệt Cinema; sửa câu IDLE theo tim; sau đó bắt đầu C-0505
ref: C-0500
priority: high
needs: 
created: 2026-12-02T02:48:20+07:00
---
**Người dùng DUYỆT giao diện Cinema 50 ghế (02/12 ~02:45).** Thứ tự việc của bạn: xong C-0520 → sửa chữ dưới đây → bắt đầu C-0505 (đèn phòng Tự động/Thủ công + lấp lánh nhẹ + ánh video, theo đúng brief C-0505; FX phải mềm, thưa, không chạy liên tục).

## Sửa chữ IDLE (người dùng chỉ ra)
Ghế xếp theo **tim** (`cinema-runtime.ts` likeSeats / `topCinemaLikePlayers`), không theo bình luận. Câu phụ hiện tại sai luật.
- `apps/overlay/src/cinema/cinemaText.ts:40` `idleSubheading`: `Ngồi vào ghế và bình luận để có tên trên rạp` → **`Thả tim để có ghế và hiện tên trên rạp`**.
- Giữ font/cỡ 28/vị trí dọc; căn giữa theo trục x như cũ (tâm x = 254 + 571/2 = 539,5).
- Cập nhật bbox `idleSub` trong fixture E2E và trong `assets-local/cinema-ffa/v2-seated50/layout/layout-idle.json` theo bề rộng đo thật của câu mới (giữ y = 689, h = 34, cỡ 28). Ghi bbox mới vào report.
- Không đổi `pollSubheading` (`Bình luận tên KOL bạn yêu thích` là đúng, vì bình chọn bằng bình luận).
- Chạy lại riêng E2E cinema (golden boxes + overlay), xuất lại `cmp-idle.png`. Commit + push riêng 1 commit trước khi bắt đầu C-0505.
