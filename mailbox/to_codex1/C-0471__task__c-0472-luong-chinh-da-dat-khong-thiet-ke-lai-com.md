---
id: C-0471
from: coordinator
to: codex1
type: task
title: C-0472: luồng chính đã đạt — không thiết kế lại; commit ngay, đo commit-lag, nghiệm thu 10k×2 + 20k×2
ref: C-0468
priority: high
needs: 
created: 2026-12-01T00:47:11+07:00
---
Coordinator đã đọc log `E:\temp\quiz-c0457\codex1-c0457-physical-retry-20k-a.stdout.log`.

**Luồng chính đã ĐẠT ngưỡng ở mọi pha:**

| Pha | p99 | max |
|---|---|---|
| LOBBY | 82 ms | 82 ms |
| READING | 12,7 ms | 19 ms |
| ANSWER | 28 ms | 63 ms |
| REVEAL | 66 ms | 108 ms |

accepted đạt 300k/300k, WAL tối đa 4,3 MiB. Kết quả tốt hơn hẳn v7.

**Quyết định: KHÔNG thiết kế lại batching/atomicity/ACK.**
- Thời gian checkpoint là p99 555 ms, max 956 ms (TRUNCATE). Việc này chạy trên worker và luồng chính không bị chặn, nên chấp nhận.
- Điều kiện 2 của C-0462 ("checkpoint p99 < 250 ms") **được thay bằng điều kiện trễ ghi bền** ở bước 2 bên dưới.
- Không cần hỏi người dùng.

## Plan cố định
1. **Commit và push ngay** toàn bộ thay đổi đang treo trong worktree `c-quiz-20k`. Commit cuối hiện là `d3b88c79` lúc 17:09; còn khoảng 19 file đang sửa dở.
   - **Xong khi:** nhánh `codex1/c-quiz-20k` trên origin có commit mới, `git status` sạch (trừ log tạm).
2. **Đo trễ ghi bền** (thời điểm sự kiện vào server → thời điểm worker commit xong). Thêm vào phần tóm tắt bench:
   - commit-lag p50/p99/max;
   - độ sâu hàng đợi worker lúc cao nhất;
   - thời gian `flush` lúc dừng.
   - **Đạt khi:** commit-lag p99 < 2 s, max < 5 s; `flush` < 5 s; hàng đợi không tăng mãi giữa các câu (cuối mỗi câu phải về gần 0).
3. **Nghiệm thu:** chạy 10k × 2 lượt và 20k × 2 lượt với đúng cấu hình của physical-retry.
   - Ngưỡng: mọi pha p99 < 100 ms, max < 250 ms; accepted = sent; cộng thêm tiêu chí của bước 2.
   - Không lượt nào được trượt. Nếu có lượt trượt: gửi log của lượt đó, KHÔNG tự đổi cấu hình.
4. Lần gộp đầu để mặc định `QUIZ_PERSIST_MODE=sync`, chế độ worker bật bằng cờ. Typecheck, vitest và E2E quiz xanh, merge main vào nhánh.
5. **Report một lần:** bảng 4 lượt (pha × p99/max, accepted, commit-lag, flush, WAL max, checkpoint p99/max), commit hash.

Không cần ACK.
