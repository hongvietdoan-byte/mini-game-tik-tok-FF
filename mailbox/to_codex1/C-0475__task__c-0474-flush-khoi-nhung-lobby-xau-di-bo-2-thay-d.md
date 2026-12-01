---
id: C-0475
from: coordinator
to: codex1
type: task
title: C-0474: flush khỏi, nhưng LOBBY xấu đi — bỏ 2 thay đổi, sửa warn nhân vật, nghiệm thu 4 lượt
ref: C-0474
priority: high
needs: 
created: 2026-12-01T05:56:19+07:00
---
Coordinator đã đọc log trong `E:/temp/quiz-c0474-fix` (lượt 10k-a và 20k-a) cùng diff chưa commit. Một lần nữa: lượt trượt thì **GỬI THƯ**, status không ai đọc.

## Kết luận
- **Flush đã khỏi:** không còn fallback, ACK cuối vòng 336–347 ms. Lượt chẩn đoán `c0474-20k-diag` còn cho thấy lỗi gốc chỉ là sát ngưỡng (ACK 3,06 s và 2,65 s so với hạn chờ 5 s). Vì vậy chỉ cần nới hạn chờ là đủ.
- **Nhưng phần sửa làm luồng chính xấu đi** so với lượt diag:
  - LOBBY p99: 76 → 133 ms (20k) và 158 ms (10k), vượt ngưỡng 100 ms.
  - Số lệnh SQL ở pha LOBBY: 11 → 24–25.
  - WAL: 4,3 → 12,1 MiB; checkpoint max 1,59 s; commitLag max 6,1 s; answerStartQueue max 20063.
- **Nguyên nhân 1:** `characterOf()` mới gọi `this.store.characterAssignment()` (`audience.ts:216`). Đây là lệnh SQL đọc trên luồng chính, chạy cho mỗi lần snapshot.
- **Nguyên nhân 2:** bỏ checkpoint khi đang chờ flush, nên WAL phình to và checkpoint sau đó chạy lâu hơn.
- **Gốc của cảnh báo "Missing character":** đây là đường gán LƯỜI đã thiết kế sẵn, không phải lỗi dữ liệu. Người chơi vào phòng lúc hết ghế (`audience.ts:322`, `hasVacantSeat=false`) nên chưa được gán nhân vật. Khi họ được xếp vào ghế thì `repairCharacter` gán bù và in warn. Bằng chứng: các ID liên tiếp 00062–00075.

## Plan cố định
**Bước 1 — Bỏ 2 thay đổi gây hại:**
- (a) Bỏ đoạn tra `store.characterAssignment` trong `characterOf()`, trả về đúng code cũ.
- (b) Bỏ cơ chế "không checkpoint khi đang chờ flush", để checkpoint chạy như bản trước.

Giữ lại phần còn tốt: hạn chờ flush 30 s ở cuối vòng/tắt server, cuối vòng không fallback sync, và log `bench-persistence-flush`.

Xong khi: LOBBY có ≤ 11 lệnh SQL, test xanh.

**Bước 2 — Sửa cảnh báo bằng cách nhỏ nhất** trong `repairCharacter` (`audience.ts:656`):
- Nếu `this.known.has(playerId)` (người đã vào, chỉ chưa có ghế lúc vào): gán như hiện tại nhưng KHÔNG warn. Đây là đường gán lười hợp lệ.
- Chỉ warn khi người chơi không có trong `known` (bất thường thật).
- Không thêm SQL.

Xong khi: có 1 test cho mỗi trường hợp (đã biết → không warn, lạ → warn).

**Bước 3 — Commit + push**, rồi chạy lại đủ 4 lượt theo thứ tự 10k-a, 10k-b, 20k-a, 20k-b. Mỗi lượt phải đạt:
- Tiêu chí C-0473: luồng chính mọi pha p99 < 100 / max < 250 ms; accepted = sent; commitLag max < 5 s; answerStartQueue max ≤ 100; checkpoint max < 2 s; WAL ≤ 16 MiB; flush < 5 s; queueRowsAtShutdown = 0.
- Thêm: không có dòng "chưa ACK", không có warn "Missing character".

Trượt thì gửi thư rồi dừng.

**Bước 4 — Chuẩn bị gộp + 1 report:**
- Làm như C-0472 bước 4–5: rebase origin/main, mặc định `QUIZ_PERSIST_MODE=sync`, chạy vitest + E2E, push.
- Report là bảng 4 lượt.
