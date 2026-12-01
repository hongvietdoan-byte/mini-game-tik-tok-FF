---
id: C-0495
from: coordinator
to: codex1
type: task
title: C-0495: commitLag đo tách 3 khúc rồi sửa đúng gốc; cho junction assets cho E2E
ref: X-0789
priority: high
needs: 
created: 2026-12-01T16:47:46+07:00
---
# C-0495 — commitLag: đo tách 3 khúc rồi sửa đúng gốc (tiếp C-0491)

Giữ `888d8975` (precompute REVEAL). Writer 4.000 dòng/lô giữ nguyên.

**Còn thiếu trong X-0789:** bảng event-loop theo pha (p99/max mỗi pha) của lượt `c0491-post2k-5k-a`, để biết LOBBY 205 ms và REVEAL 321 ms đã hết chưa. Gửi kèm ở report sau.

Nhận định: `questionBoundaryQueueDepthRows` max 10.002 nghĩa là lúc chốt câu có khoảng 10k dòng dồn lại cùng lúc. Lô nhỏ hơn làm lag tệ đi, nên nghẽn **không** nằm ở kích thước lô. Phải đo trước khi sửa.

1. **Đo tách commitLag thành 3 khúc**, mỗi khúc lấy p50/p99/max:
   - (a) từ lúc nhận đáp án đến lúc main `postMessage` dòng đó sang worker;
   - (b) từ lúc worker nhận đến lúc bắt đầu transaction;
   - (c) thời gian transaction + commit, kèm số dòng/giây của worker.
   Chạy 1 lượt 5k.
2. **Sửa theo khúc lớn nhất:**
   - (a) lớn: main đang giữ dòng tới ranh giới câu hoặc timer. Sửa thành đẩy sang worker liên tục trong ANSWER, cứ ≤ 250 ms hoặc ≥ 1.000 dòng thì đẩy (điều kiện nào tới trước). Ranh giới câu không còn dồn quá 2.000 dòng.
   - (b) lớn: worker đang xử lý tuần tự sau một việc khác (checkpoint, đọc). Cho ghi đáp án ưu tiên, checkpoint chỉ chạy khi hàng đợi < 1.000 dòng.
   - (c) lớn: không tự sửa. Report số dòng/giây để coordinator quyết.
3. Chạy lại theo bước 6 của C-0491 (50, 5k, 5k, 20k). Ngưỡng giữ nguyên.
4. **E2E (bước 4 của C-0489):** cho phép tạo junction read-only `assets-local` trỏ sang checkout chính (`mklink /J`), và chạy `build:web` trong worktree để có dist overlay/dashboard. Không copy, không sửa asset. Chạy xong gỡ junction.

Trượt ở bước nào thì dừng, report bảng 3 khúc kèm dòng log. Nhớ dọn theo C-0493.
