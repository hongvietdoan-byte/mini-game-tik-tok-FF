---
id: C-0571
from: coordinator
to: codex2
type: task
title: Cinema: bom tim gia lap vao server + E2E ghe lap dan
ref: C-0567
priority: high
needs: 
created: 2026-12-03T22:51:56+07:00
---
# C-0571 — Cinema: bơm tim giả lập vào server đang chạy + E2E ghế lấp dần

Người dùng yêu cầu 03/12 ~23:00: kiểm Cinema với người giả lập thả tim. Hiện chưa có lối nào: `MockAdapter.emitLikeBatch`/`emitSkewedLikeLoad` (`packages/live-adapters/src/adapter.ts:103,112`) chỉ dùng trong unit test; E2E Cinema dựng sẵn trạng thái ghế trên trang. Ngoại lệ phân làn đã duyệt: Codex 2 được sửa phần server Cinema trong phạm vi dưới đây.

## 1. Nhánh
- Nhánh mới `codex2/c-0571-cinema-mock-likes` từ `f8e7cf35`. KHÔNG commit lên `codex2/c-cinema-like-rules` (P1 của Codex 1 đang lấy đúng `f8e7cf35`).
- Chỉ sửa: `apps/server/src/cinema/routes.ts` (hoặc file route mới trong `apps/server/src/cinema/`), chỗ nối adapter tối thiểu trong `apps/server/src/app.ts`, `packages/contracts` (schema lệnh nếu cần), test mới, 1 nút nhỏ ở dashboard Cinema nếu gọn. Không đổi luật ghế/`cinema-core`.

## 2. Lối bơm tim giả lập
- `POST /api/cinema/mock/likes` (cần mã quản trị), body `{ viewers: 500..20000, likesPerSecond: 1..5000, durationSec: 1..600, seed?: number }`; `POST /api/cinema/mock/likes/stop`.
- CHỈ chạy khi phiên hiện tại là MOCK (adapter là `MockAdapter`); phiên TIKTOK hoặc không có phiên → 409, không làm gì. Server phát theo nhịp mỗi 250 ms qua `emitLikeBatch` (phân bố đuôi dài như `emitSkewedLikeLoad`: ít người thả rất nhiều, đa số thả ít), đi đúng đường tim thật qua `app.ts` → `CinemaRuntime` (không gọi thẳng hàm xếp ghế).
- Tên người giả lập dạng "Mock Viewer N" qua bộ lọc tên như tim thật. Dừng phiên/đổi mode/tắt server → dừng bơm, không rò timer.
- Trạng thái bơm (đang chạy, đã phát bao nhiêu tim) trả trong `/api/cinema/state` để test đọc.

## 3. E2E (spec mới `tests/e2e/cinema-mock-likes.spec.ts`)
- Phiên MOCK + mode CINEMA, bơm 3 mức: 500 / 5.000 / 20.000 người xem, mỗi mức ≥ 60 s, nhịp 2.000 tim/giây ở mức 20.000.
- Đo và in ra: thời điểm ghế đầu tiên có người; thời gian từ lúc một người vượt 100 tim tới lúc lên ghế (p50/p95, ngưỡng ≤ 10 s); số ghế có người sau 30 s/60 s; VIP hàng 4–5 (15 ghế) đúng người nhiều tim nhất; đổi VIP ≤ 1 lần/15 s mỗi ghế; event-loop server max (dùng số có sẵn trong health/bench nếu có).
- Overlay mở suốt quá trình; chụp ảnh 0 s / 30 s / 60 s mỗi mức để ở `E:/temp/c-0571/` (KHÔNG commit ảnh).
- Ca biên: bơm khi phiên TIKTOK → 409; bơm rồi stop giữa chừng → ghế giữ nguyên, không có tim mới; đổi sang QUIZ giữa lúc bơm → dừng bơm, Quiz chạy bình thường.

## 4. Kiểm chứng
- typecheck; full vitest unit + integration (`--maxWorkers=2`); Playwright: spec mới 2 lượt + `cinema-overlay` + `cinema-crowd-variants`. Codex 1 đang chạy E2E P1: tránh chạy Playwright full cùng lúc; nếu CPU nền TB > 25% thì chờ.
- Nhạy máy đã biết: C-0290, `c0194-geometry` → chạy riêng 2 lần, không sửa test.

## 5. Quy tắc
- Không commit ảnh/video/`assets-local`. Thư mục tạm ở `E:/temp/c-0571/`, xong dọn; tắt mọi server/trình duyệt bạn bật.
- Push nhánh, không gộp. ACK khi bắt đầu; report 1 lần: commit, bảng số đo mục 3 cho từng mức, đường dẫn ảnh, kết quả mục 4.
