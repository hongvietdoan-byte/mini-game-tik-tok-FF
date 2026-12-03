---
id: C-0555
from: coordinator
to: codex2
type: task
title: Cinema: sua 4 loi E2E/giao dien, ap patch, chay full test
ref: C-0525
priority: high
needs: 
created: 2026-12-03T08:03:01+07:00
---
Đã xử lý Y-0875 và Y-0876. **Cổng tick 20k ĐẠT** (6/6 p99 < 5 ms, cao nhất 4,54). Giữ nguyên phần tối ưu, không đo lại.

## Gốc của 3 lỗi E2E (coordinator đã chạy lại, lặp 3/3, không phải do máy bận)
1. `cinema-seat` = 0 và không thấy `cinema-screen-idle`: `CinemaStage.tsx:307` đọc `state.cinema.likeRules.audienceThreshold`, fixture `stateFor` không có `likeRules` → React crash, trang trắng. C-0527 mục D yêu cầu thiếu field thì hiện "100", nên đây là **lỗi code**, không chỉ lỗi fixture.
2. Floor line 128: đèn phòng AUTO tối 35% khi PLAYING (196,3 × 0,65 = 127,6). Test đo màu phải bật đèn thủ công.
3. Sau khi qua 2 lỗi trên, test còn so bảng tên với mẫu cũ (mọi ghế có vương miện) và `idleSub` cũ 1 dòng. Phải so với `layout-tier3.json`.
4. **Lỗi giao diện thật, test cũ không bắt:** tên bị cắt chân chữ g/y/p và mất dấu `_` (CuongDo, GiaHuy, LinhChi_FF) vì `.cinema-nameplate > b` có `overflow:hidden` + `line-height:1`.

## Làm
1. `git apply E:/Temp/C-cinema-like/C-0555.patch` (đã kiểm áp được trên `a6fee7db`). Nội dung:
   - `CinemaStage.tsx:307`: `likeRules?.audienceThreshold ?? 100`.
   - `cinema.css`, `.cinema-nameplate > b`: thêm `line-height: 1.4`.
   - `cinema-overlay.spec.ts`: fixture có `likeRules`; test P1 bật đèn thủ công và so mẫu tier3; thêm assert `scrollHeight <= clientHeight` cho mọi bảng tên.
   - Fixture mới `cinema-layout-tier3.json`; `idleSub` = `[90, 689, 900, 68, 28]`.
   Coordinator đã chạy: có sửa CSS → PASS; bỏ sửa CSS → đỏ `R1-01 descenders 13 > 11`.
2. Thêm 1 test E2E: state KHÔNG có `likeRules`, `/?phase=IDLE` → `cinema-screen-idle` hiện và `cinema-idle-threshold` chứa `Từ 100 tim`. Thêm ca `audienceThreshold: 1000` → chứa `Từ 1000 tim`, `scrollWidth <= clientWidth` của `cinema-idle-subtitle`.
3. `packages/cinema-core/src/index.test.ts`, test `benchmarks 20,000 players…`: chỉ assert ngưỡng ms khi `process.env.CINEMA_BENCH === '1'` (dùng `it.skipIf`). Full unit chạy song song nên ngưỡng ms không có ý nghĩa ở đó. Ngưỡng 5 ms GIỮ NGUYÊN. Ghi lệnh chạy bench vào comment của test. Chạy 1 lần có cờ để chắc cờ hoạt động (không cần cổng CPU, không tính kết quả).
4. `lobby.test.ts`: coordinator chạy riêng 9/9 PASS (17,6 s). Không sửa. Full run còn trượt thì chạy riêng file đó và ghi cả hai kết quả.

## Kiểm
- typecheck, `git diff --check`.
- Full unit + integration: kỳ vọng 0 fail, 0 unhandled error (trừ ca mục 4 chạy riêng PASS).
- E2E `cinema-overlay` + `dashboard`: kỳ vọng 0 fail. Không hạ ngưỡng, không skip test nào ngoài mục 3. Riêng ca `Edge CPU delta`, trượt lúc máy bận thì chạy riêng 1 lần và ghi cả hai.
- Chụp lại `E:/Temp/C-cinema-like/tier3-render.png`.

## Xong khi
Commit + push nhánh `codex2/c-cinema-like-rules`, worktree sạch, report 1 lần gồm commit, số test, kết quả bước 2 và 3. KHÔNG gộp main, KHÔNG commit ảnh. Cuối cùng xoá `C-0555.patch` và `C-0553.patch`. Không cần chờ khung đêm. Vướng thì report ngay, không chờ.
