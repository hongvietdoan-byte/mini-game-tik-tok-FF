---
id: C-0474
from: coordinator
to: codex1
type: task
title: C-0473: 20k-a lộ 2 lỗi thật (flush cuối vòng >5s, 31 missing character) — plan 5 bước
ref: C-0473
priority: high
needs: 
created: 2026-12-01T04:54:31+07:00
---
Coordinator đã đọc `codex1-c0473-20k-a`. Luồng chính ĐẠT (mọi pha p99 ≤ 74 ms, max ≤ 75 ms; accepted 300000/300000). Nhưng có **2 lỗi thật**, lần đầu xuất hiện (10k-a, 10k-b, physical-retry-20k đều = 0):

1. **Flush cuối vòng/tắt server trượt:** `SQLite worker flush vẫn chờ ACK seq=5511 sau 5000ms` → `chuyển phần còn lại sang ghi đồng bộ` (3 lần, stdout dòng 326–327, 486). Thiếu luôn dòng `bench-persistence-summary`. Ghi đồng bộ trên luồng chính lúc kết thúc vòng là rủi ro live: vòng sau có thể bị đứng.
2. **31 cảnh báo `Missing character assignment repaired before public snapshot`** (server.log từ dòng ~113, người chơi MOCK:bench-10001..10031, ngay ở LOBBY). `audience.ts:654`.

Nhắc lại: lượt trượt thì **gửi thư report**, đừng chỉ ghi status.

## Plan cố định (làm đúng thứ tự, mỗi bước có tiêu chí xong)

**Bước 1 — Đo, chưa sửa (chạy 1 lượt 20k có log):**
- Lúc gọi flush: số dòng queue, số byte WAL, worker đang làm gì (statement/checkpoint nào, chạy được bao lâu).
- Sau khi quá 5 s vẫn chờ tiếp, ghi **thời điểm ACK thật sự về** (đừng bỏ qua).
- Thời lượng đoạn fallback sync và nó chạy ở luồng nào; event-loop max trong lúc đó.
- Luôn in `bench-persistence-summary`, kể cả khi có fallback.
- Xong khi: có 4 con số trên trong 1 đoạn log.

**Bước 2 — Sửa flush (`runtime.ts:3108` `flushCommentPersistence`, cắt `Math.min(5_000, …)`):**
- **Kết thúc vòng:** KHÔNG fallback sync. Chờ ACK bất đồng bộ, tối đa 30 s, queue vẫn giữ trong RAM; màn VICTORY/LOBBY vòng sau vẫn chạy bình thường.
- **Tắt server:** chờ ACK tối đa 30 s rồi mới fallback sync.
- Khi đang chờ flush: worker không chạy checkpoint TRUNCATE; checkpoint sau khi ACK.
- Xong khi: lượt 20k không còn dòng "chưa ACK", flush ACK < 5 s, có `bench-persistence-summary`, test đơn vị cho 2 nhánh (vòng/tắt server) xanh.

**Bước 3 — Sửa 31 cảnh báo nhân vật:**
- Tìm vì sao snapshot công khai ở LOBBY thấy người chơi chưa có nhân vật: lệnh `assignCharacter` mới vào staging, snapshot lại đọc từ SQLite/bản cũ. Sửa để snapshot đọc map nhân vật trong RAM, chỉ đổi phạm vi nhỏ nhất.
- Xong khi: 20k = 0 cảnh báo `Missing character`, có test tái hiện (join rồi snapshot ngay trước khi worker commit).

**Bước 4 — Nghiệm thu lại đủ 4 lượt** vì có đổi code: 10k-a, 10k-b, 20k-a, 20k-b. Dùng tiêu chí trong C-0473, thêm 2 điều kiện: 0 dòng "chưa ACK" và 0 dòng "Missing character". Lượt nào trượt thì gửi thư rồi dừng.

**Bước 5 — Chuẩn bị gộp + 1 report:** giống bước 4–5 của C-0472 (rebase origin/main, mặc định `QUIZ_PERSIST_MODE=sync`, chạy vitest + E2E, push). Report gồm bảng 4 lượt và đoạn số đo của bước 1.
