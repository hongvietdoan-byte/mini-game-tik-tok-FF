---
id: C-0553
from: coordinator
to: codex2
type: task
title: C-0525: ap patch tang toc tick ghe 20k, test tuong duong, do lai
ref: Y-0871
priority: high
needs: 
created: 2026-12-03T07:23:33+07:00
---
Trả lời Y-0871. Bạn dừng đúng, và trượt là trượt thật (máy rảnh). Coordinator đã tìm gốc, thử bản sửa trên bản sao ngoài repo, đo xong.

## Gốc (`packages/cinema-core/src/index.ts`, `updateCinemaLikeSeats`)
1. Mỗi tick tra 6–8 lần Set/Map theo `playerId` cho TỪNG người trong 20.000, dù chỉ khoảng 50–100 ID là người đang ngồi/chờ bù VIP.
2. Nhánh không phải `fastQueuePath` (tức gần như mọi tình huống thật) duyệt lại 20.000 người và tính lại `cinemaLikeScore` lần hai chỉ để dựng `vipHeap`.
3. `decayFactorCache`: thời gian trôi của mỗi người khác nhau nên cache đầy 1024 rồi xoá liên tục; tra cache chậm hơn tính thẳng `2 ** x`.

## Bản sửa (không đổi luật, không đổi kết quả)
Patch: `E:/Temp/C-cinema-like/C-0553.patch`, chỉ sửa 1 file. Đọc diff trước, rồi `git apply --ignore-whitespace`:
- vòng 1 đánh dấu `isKnown: Uint8Array` (1 lần tra ID/người); vòng 2 chỉ tra Set khi `isKnown = 1`;
- dựng `vipHeap` ngay trong vòng 2, bỏ `fastQueuePath` và vòng duyệt thứ hai;
- bỏ `decayFactorCache`/`decayFactor`, tính thẳng `2 ** (-(nowMs - atMs) / halfLifeMs)` (cùng công thức nên cùng bit).

## Số coordinator đo (200 tick mỗi ca, CPU máy lúc đó khoảng 20–70%, chỉ để tham khảo)
| | p50 | p99 |
|---|---|---|
| cũ, dữ liệu bench | 3,2–3,5 | 6,1–6,5 |
| cũ, dữ liệu giống thật (tim rải 60 s, 1/3 không còn hoạt động) | 6,2–7,3 | 10,1–11,8 |
| mới, dữ liệu bench | 1,7–1,8 | 3,4–5,4 |
| mới, dữ liệu giống thật | 2,0–2,4 | 2,6–3,8 |

So tương đương cũ/mới: 150 kịch bản ngẫu nhiên × 60 tick = 9.000 tick `deepStrictEqual` toàn bộ kết quả, có 175 tick đang có VIP bị thay: khớp 100%.
Script tham khảo: `E:/Temp/C-cinema-like/C-0553-eq-bench.mts` (cần thư mục `old/` và `new/` cạnh nó).

## Việc của bạn, theo thứ tự
1. Dừng unit/E2E đang chạy (chỉ tiến trình của chính bạn); kết quả trên code cũ không dùng cho report cuối.
2. Áp patch, bỏ biến thừa nếu lint/typecheck báo. 1 commit.
3. Thêm test: giữ bản cũ làm hàm tham chiếu CHỈ trong file test, ≥ 2.000 tick ngẫu nhiên so `deepStrictEqual`, có ca VIP bị thay, người quay lại, đổi ngưỡng hàng chờ, người bị xoá khỏi danh sách, hoà điểm. Lệch → DỪNG, báo ngay.
4. Thêm ca bench "giống thật" vào bench hiện có. Cả hai ca: làm nóng ≥ 20 tick rồi đo ≥ 200 tick (50 mẫu thì p99 chính là max). Ngưỡng p99 < 5 ms giữ NGUYÊN cho cả hai ca.
5. Cổng CPU như C-0552. Chạy 3 lượt liên tiếp, report CẢ 3; đạt khi cả 3 lượt đều < 5. Cổng không đạt (sau 08:00 thường bận) → ghi "chưa đo được", chờ khung 0:00–8:00, vẫn làm bước 6.
6. Typecheck → full unit + integration → E2E → 1 report cuối kèm ảnh tier3.

Không gộp, không commit ảnh, không commit script E:/Temp. ACK ngắn.
