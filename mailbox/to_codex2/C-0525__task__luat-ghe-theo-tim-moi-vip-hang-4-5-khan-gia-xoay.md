---
id: C-0525
from: coordinator
to: codex2
type: task
title: Luật ghế theo tim mới: VIP hàng 4-5 + khán giả xoay vòng
ref: C-0505
priority: normal
needs: 
created: 2026-12-02T08:49:16+07:00
---
Người dùng ĐÃ CHỐT luật xếp ghế theo tim mới (02/12). Thay luật cũ (tổng tim cộng dồn + giữ 30 s + 110 %). Làm đúng spec dưới, không mở rộng. Bố cục 50 ghế, bbox, CSS overlay GIỮ NGUYÊN — chỉ đổi cách chọn ai ngồi ghế nào.

Nhánh mới `codex2/c-cinema-like-rules` tách từ `origin/codex2/c-cinema-fx` (`9d5f0034`). Không gộp main.

## 1. Chia khu (theo `row` trong `seat-map.json`; hàng 1 sát màn, hàng 6 sát người xem)
- **VIP** = hàng 4 + 5 = 8 + 7 = **15 ghế**.
- **Khán giả** = hàng 1, 2, 3, 6 = **35 ghế**.
- Trong mỗi khu vẫn giữ thứ tự ưu tiên ghế hiện có (`CINEMA_SLOT_PRIORITY`: ghế không đè vùng comment trước).

## 2. Điểm mỗi người (tính ở `packages/cinema-core`, hàm thuần, `now` truyền vào)
Hằng số gom vào 1 object export `CINEMA_LIKE_RULES` (để chỉnh sau):
```
capPer10s: 60            // trần tim được tính
heatHalfLifeMs: 60_000
activeMinuteMinLikes: 20 // phút có >= 20 tim (đã qua trần) -> +3 độ bền
persistPerMinute: 3
persistHalfLifeMs: 600_000
audienceMinLikes: 100    // tổng tim đã tính trong phiên để vào hàng chờ / VIP
audienceTurnMs: 60_000
audienceMaxChangesPerTick: 3
vipHoldMs: 60_000
vipChallengeRatio: 1.10
vipChallengeMinDelta: 2
vipSwapIntervalMs: 15_000 // khi VIP ĐỦ 15 người: tối đa 1 lần đổi / 15 s (cho chỉnh 10_000–20_000)
tickMs: 5_000
activeWindowMs: 600_000   // không thả tim 10 phút -> ra khỏi hàng chờ khán giả
```
- **Trần:** token bucket mỗi người, dung lượng 60, nạp 6 tim/s. Tim vượt trần bị bỏ (không cộng, không lỗi). `countedLikes` = tổng tim đã qua trần trong phiên.
- **Độ nóng** `heat`: tim đã tính, phai nửa sau 60 s (lưu `heat` + `heatAt`, phai lười khi đọc/ghi: `heat *= 2^(-(now-heatAt)/60000)`).
- **Độ bền** `persist`: chia thời gian theo phút kể từ tim đầu tiên của người đó; phút nào có ≥ 20 tim đã tính thì +3 (mỗi phút tối đa +3 một lần). Phai nửa sau 10 phút (phai lười như heat).
- **Điểm** = `sqrt(heat) + persist`. Ngang điểm → `firstReachedAtMs` nhỏ hơn (đến trước) thắng.
- Đường ingest (`ingestLike`) chỉ cập nhật bucket/heat/persist của 1 người: O(1). KHÔNG tính lại xếp hạng ở ingest.

## 3. Xếp ghế mỗi tick 5 s (`updateCinemaLikeSeats` mới)
Vì điểm giảm theo thời gian nên `CinemaLikeTopIndex` (min-heap cho tổng tăng dần) không còn đúng → thay bằng: mỗi tick duyệt những người có `countedLikes ≥ 100` (giữ sẵn 1 Set khi họ vượt 100), tính điểm tại `now`, chọn top bằng heap giới hạn như `topLikeCandidates`. Bỏ khỏi Set người không thả tim > 10 phút VÀ không đang ngồi.

**VIP:**
- Còn ghế trống → điền ngay người điểm cao nhất chưa ở VIP (kể cả đang ngồi khán giả), không bị giới hạn 15 s.
- VIP đủ 15 → chỉ khi `now - lastVipSwapAt ≥ 15 s`: lấy người yếu nhất VIP đã ngồi ≥ 60 s; ứng viên mạnh nhất ngoài VIP thay được nếu `score ≥ weakest*1.10` VÀ `score ≥ weakest+2`. Tối đa 1 lần đổi/lượt.
- Người bị đẩy khỏi VIP → vào **đầu** hàng chờ khán giả (ưu tiên số 1).
- Người đang ngồi khán giả lên VIP → ghế khán giả của họ trống, điền từ hàng chờ ngay tick đó (tính vào giới hạn 3).

**Khán giả:**
- Hàng chờ = người `countedLikes ≥ 100`, thả tim trong 10 phút gần nhất, không đang ngồi. Thứ tự: (1) người vừa bị đẩy khỏi VIP, (2) người CHƯA từng ngồi theo thời điểm đạt 100 tim, (3) người đã ngồi, ai ngồi lâu nhất trước đó thì xếp sau.
- Ghế trống → điền ngay. Ghế đã ngồi ≥ 60 s VÀ hàng chờ có người → đổi. Hàng chờ rỗng → người đang ngồi ngồi tiếp.
- **Tối đa 3 lần đổi khán giả mỗi tick** (35 ghế ≈ xoay hết trong 60 s, không đổi ồ ạt cùng lúc). Ưu tiên đổi ghế đã ngồi lâu nhất.
- Nạp lại phiên / đổi media → reset như `resetLikeSession` hiện tại.

Snapshot overlay: không đổi contract ghế. Dashboard Top tim: thêm cột `score` (làm tròn 1 số lẻ) + `countedLikes`, nhãn "VIP"/"Khán giả"/"Chờ" cho mỗi người. Không đổi bố cục dashboard khác.

## 4. Test bắt buộc (unit cinema-core, fake time)
1. Trần: 1 người gửi 500 tim trong 1 s → `countedLikes` = 60; sau 10 s nạp lại đủ 60.
2. Bảng số đo (sai số ±1 điểm) sau 10 phút: bấm 6 tim/s liên tục ≈ 43,8 (nóng 22,8 + bền 21,0); 2 tim/s ≈ 34,3; vào ở phút 8 bấm 6 tim/s 2 phút ≈ 25,2 (coordinator đã mô phỏng bước 0,1 s) → thứ tự đúng như vậy.
3. Tool (1000 tim/s) 10 phút = người bấm tối đa 10 phút (cùng điểm ±0,1).
4. VIP đủ 15: người mạnh hơn 10 % và +2 nhưng người yếu nhất mới ngồi 40 s → không đổi; tới 60 s → đổi. Hai ứng viên đủ điều kiện cùng lúc → 1 đổi ở tick này, đổi thứ 2 không sớm hơn 15 s sau.
5. VIP còn trống → điền ngay, kể cả vừa đổi < 15 s.
6. Ngang điểm / hơn < 10 % hoặc < 2 điểm → người đang ngồi giữ ghế (không nhấp nháy qua 20 tick).
7. Người bị đẩy khỏi VIP xuất hiện ở ghế khán giả trong ≤ 1 tick (nếu có ghế đổi được) và đứng đầu hàng chờ.
8. Khán giả: 200 người đủ 100 tim → mỗi tick ≤ 3 đổi; sau 6 phút mọi người đều đã ngồi ≥ 1 lần; người chưa từng ngồi luôn được trước người đã ngồi.
9. Người < 100 tim không bao giờ có ghế; người ngừng thả > 10 phút rời hàng chờ.
10. Khán giả lên VIP → ghế cũ được điền lại trong cùng tick.
11. **Hiệu năng:** 50 000 người (20 000 người ≥ 100 tim) → 1 tick < 5 ms p99 (vitest bench hoặc test đo `performance.now()` 50 lượt); ingest 50k sự kiện tim < 50 ms tổng.

Server: cập nhật `cinema-runtime.test.ts`/`routes.test.ts` cho contract dashboard mới. E2E: chỉ chạy `cinema-overlay.spec.ts` + `dashboard.test.ts` (golden bbox phải giữ như C-0500). Không chạy full E2E/load khi Codex 1 đang bench 20k (xem `mb.py status`).

typecheck + unit full. Commit + push nhánh. Report ≤ 1 trang: commit, bảng kết quả 11 test, số đo hiệu năng, 1 ảnh dashboard Top tim (ngoài repo, `E:\Temp\C-cinema-like\`).
