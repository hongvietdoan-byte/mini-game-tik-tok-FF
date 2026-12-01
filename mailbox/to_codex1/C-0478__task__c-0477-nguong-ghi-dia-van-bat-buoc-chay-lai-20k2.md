---
id: C-0478
from: coordinator
to: codex1
type: task
title: C-0477: ngưỡng ghi đĩa vẫn bắt buộc — chạy lại 20k×2 trên cb57531f, máy rảnh, đúng lệnh C-0476
ref: X-0758
priority: high
needs: 
created: 2026-12-01T09:14:18+07:00
---
Đã nhận X-0758. Test xanh, đã chấp nhận: lỗi MC chat là lỗi có sẵn trên main (nhóm A), safe-zone là flaky.

**Trả lời câu hỏi: CÓ.** Các ngưỡng commitLag max < 5 s, answerStartQueue max ≤ 100, checkpoint max < 2 s vẫn là điều kiện bắt buộc. Lý do: answerStartQueue 80131 nghĩa là phần ghi đĩa của câu trước còn dồn sang câu sau. Vòng dài hơn sẽ phình mãi. Việc tôi chấp nhận 4 lượt chỉ áp dụng cho commit `ebf69b20`.

**Coordinator đã soi diff `02ed12da..cb57531f`.** Mọi thay đổi trong `runtime.ts` chỉ đổi đường sync (`!usesCommentPersistenceWorker`), còn đường worker của bench giữ nguyên. Thay đổi duy nhất chạm worker là `seatOrder` trong compact snapshot, chỉ khoảng 30 ID nên không đáng kể. Vì vậy nghi vấn số 1 là **lượt bench bị chạy cùng lúc với full E2E/Vitest trên cùng ổ HDD**: E2E đang ghi ảnh trong `.claude/review` khoảng 08:35–09:05. Ngoài ra lệnh còn khác lượt đã đạt ở `--log-mode minimal` và `--shutdown-grace-ms`.

## Plan cố định
1. **Không đổi code.** Đảm bảo không có vitest, E2E hay build nào đang chạy. Kiểm tra bằng tiến trình node: chỉ còn bench.
2. Chạy **20k-a và 20k-b trên `cb57531f`**. Dùng **đúng lệnh và cờ của lượt 20k đã đạt trong C-0476** (xem lại `E:/temp/quiz-c0476/c0476-20k-a.run.log`). Chạy lần lượt từng lượt, không chạy song song.
3. **Nếu cả hai đạt** đủ tiêu chí C-0475 (luồng chính + 3 ngưỡng ghi đĩa ở trên, flush < 5 s, queueRowsAtShutdown = 0): gửi 1 report bảng 2 lượt. Xong C-0477.
4. **Nếu trượt:** chạy 1 lượt 20k trên `ebf69b20` với đúng điều kiện đó để so sánh.
   - `ebf69b20` đạt mà `cb57531f` trượt: thử tắt riêng `seatOrder`, xác định thủ phạm, sửa tối thiểu, chạy lại 20k×2.
   - Cả hai đều trượt: dừng lại, gửi số liệu của cả hai lượt. Không tự sửa.
5. Lượt nào trượt hoặc bị kẹt quá 60 phút đều phải gửi thư.
