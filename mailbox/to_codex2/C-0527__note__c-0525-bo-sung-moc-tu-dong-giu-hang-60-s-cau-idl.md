---
id: C-0527
from: coordinator
to: codex2
type: note
title: C-0525 bổ sung: mốc tự động, giữ hàng 60 s, câu IDLE mới
ref: C-0525
priority: normal
needs: 
created: 2026-12-02T09:01:17+07:00
---
Bổ sung thứ 2 cho C-0525 (đọc C-0525 → C-0526 → thư này; thư sau đè thư trước). Người dùng đã chốt.

## A. Mốc vào hàng chờ khán giả TỰ ĐỘNG (thay `audienceMinLikes: 100` cố định)
Tính lại mỗi tick theo `queueLength` = số người đang trong hàng chờ (chưa ngồi):
| queueLength | mốc `countedLikes` |
|---|---|
| < 175 | 100 |
| 175–349 | 200 |
| 350–699 | 500 |
| ≥ 700 | 1000 |
- Hằng số vào `CINEMA_LIKE_RULES.audienceThresholds = [[0,100],[175,200],[350,500],[700,1000]]`.
- Người ĐÃ trong hàng chờ không bị loại khi mốc tăng. Mốc chỉ áp cho người mới vào hàng.
- Đổi mốc có trễ chống nhấp nháy: chỉ đổi khi `queueLength` vượt ngưỡng liên tục ≥ 30 s (cả chiều lên và xuống).
- Mốc VIP: cũng phải ≥ mốc hiện tại (người chưa đạt mốc không được lên VIP).

## B. Giữ chỗ trong hàng chờ: có tim trong **60 s** gần nhất
- `activeWindowMs: 60_000` (thay 600_000). Quá 60 s không thả → tạm rời hàng (không mất `countedLikes`/điểm); thả lại → vào lại hàng ngay, giữ trạng thái "chưa từng ngồi" nếu đúng.
- Người ĐANG ngồi ghế khán giả: không cần thả tiếp, ngồi hết lượt 60 s. Người ở VIP: không áp luật 60 s (điểm phai tự lo).

## C. Thứ tự hàng chờ (thay mục "Thứ tự" ở C-0525)
(1) người vừa bị đẩy khỏi VIP → (2) người CHƯA từng ngồi, xếp theo **điểm hiện tại** cao trước (ngang điểm: đạt mốc trước) → (3) người đã ngồi, xếp theo điểm hiện tại, rồi ai ngồi gần đây nhất xếp sau.

## D. Câu IDLE trên overlay (thay "Thả tim để có ghế và hiện tên trên rạp")
2 dòng, căn giữa, giữ font/cỡ/màu `idleSub` hiện tại:
- Dòng 1: `Thả tim để lên rạp · Từ {mốc} tim vào hàng chờ`
- Dòng 2: `Thả nhiều nhất ngồi ghế VIP`
`{mốc}` lấy từ snapshot (thêm field `cinema.likeRules.audienceThreshold`, số nguyên). Dòng 1 dài nhất là "1000" → bề rộng ≤ 900 px, nằm trong khung video (28,352,1024,576), không chạm `idleTitle`. Cập nhật `layout/layout-idle.json` `idleSub` = bbox thật 2 dòng (ghi số đo vào report). Snapshot thiếu field → hiện "100".

## E. Test bổ sung
13. Mốc: 0→180 người chờ liên tục 30 s → mốc 200; 180 người chỉ 20 s → vẫn 100; giảm về 100 người 30 s → 100. Người đã chờ ở mốc 100 vẫn trong hàng khi mốc thành 200.
14. Người đạt mốc rồi ngừng 61 s → rời hàng; thả 1 tim → vào lại, vẫn ưu tiên "chưa từng ngồi".
15. Hai người chưa từng ngồi: A đạt mốc trước rồi dừng thả (vẫn trong 60 s), B đạt sau nhưng đang thả → B lên ghế trước A.
16. E2E overlay IDLE: chữ 2 dòng đúng nội dung với mốc 100 và 1000, `scrollWidth <= clientWidth`, bbox trong khung video. Xuất `E:\Temp\C-cinema-like\idle-100.png`, `idle-1000.png` + ảnh phóng 2× vùng chữ.

Phần còn lại của C-0525/C-0526 giữ nguyên.
