---
id: C-0551
from: coordinator
to: codex1
type: task
title: Chia lat tinh danh hieu cuoi vong (ra-build-evaluate), roi chay 20k-6f toi da 6 lan
ref: X-0856
priority: high
needs: 
created: 2026-12-03T02:25:56+07:00
---
Trả lời X-0856. Bạn dừng đúng. Coordinator đã đọc log 3 lượt. **3 lượt đó vẫn KHÔNG tính** (NOISY), chỉ dùng để chẩn đoán.

## Kết quả đọc log (chẩn đoán)
- `transition-transaction` REVEAL: trung vị 26–27 ms, max 54 / 52 / 37 (trước: 95–108). Ingest phẳng ~0,6 ms từ đầu tới cuối. Bước 1–3 đúng hướng, giữ nguyên.
- Lateness lớn nhất log server ghi được ở REVEAL: 73,94 / 93,19 / 68,05.
- **Còn 1 chỗ vượt cổng ở cả 3 lượt: `ra-build-evaluate` 47,89 / 40,68 / 43,20 (cổng < 40).** `ra-persist` 38,12 / 35,16 / 26,80, sát cổng.
- `stage-persist-ranking` trung vị 22–27; lần 95 ms ở r2 (q07) rơi vào lúc máy bận. CHƯA sửa; nếu lượt CLEAN vẫn > 60 thì report.

## Gốc của `ra-build-evaluate`
Harness cho 20.000 người đều trả lời đúng 15/15 (`mock_round_load_producer.mjs:173`), nên TẤT CẢ đồng hạng 1. `topCandidates` không loại được ai; `rankMetric` sắp đủ 20.000 người HAI lần (LONGEST_STREAK và MOST_CORRECT), chạy đúng 1 lần mỗi vòng nên JIT chưa nóng. Coordinator microbench 20k đồng hạng: lần đầu 49,6 ms + gắn tên 7,6; lần sau ~25 ms. Số 1,08 ms trước đây là ca ít đồng hạng và đã nóng. Đồng hạng đông là ca thật (câu dễ), nên sửa code, KHÔNG đổi harness.

## Sửa (1 commit, chỉ chia lát, không đổi kết quả)
1. `packages/quiz-core/src/achievements.ts:247` `evaluateRoundAchievementSummary(roundId, closedQuestionCount, players, part?: 'STREAK' | 'REST')`:
   - không truyền `part` → y như hiện tại (đủ 4 kết quả, đúng thứ tự);
   - `'STREAK'` → chỉ `[LONGEST_STREAK]`, không dựng `correctPlayers`;
   - `'REST'` → `[MOST_CORRECT, FULL_PARTICIPATION, FIRST_CORRECT]`, không dựng `streakPlayers`.
2. `apps/server/src/runtime.ts:3909` tách `evaluateCachedRoundAchievements` thành 2 hàm: `buildRoundAchievementPlayers()` (vòng for dựng `players`) và `evaluateRoundAchievementPart(roundId, players, now, part?)` (evaluate + gắn tên). `evaluateCachedRoundAchievements` gọi lại 2 hàm này không `part`, để đường đồng bộ ở `persistRoundAchievements` không đổi.
3. `runtime.ts:3935` `scheduleRoundAchievementPrecompute`: chuỗi timer `setTimeout(…, 0)` nối tiếp, mỗi timer 1 việc:
   - `ra-build-evaluate`: dựng `players` + part `STREAK`;
   - `ra-evaluate-rest`: part `REST` (dùng lại mảng `players`);
   - `ra-persist`: `persistAchievementResults` cho kết quả STREAK;
   - `ra-persist-rest`: 3 kết quả còn lại, rồi MỚI đặt `roundAchievementsPrecomputed`.
   - Chụp `closedCount = this.roundAchievementClosedQuestions.size` ở timer đầu. ĐẦU mỗi timer sau kiểm `roundAchievementCacheValid`, đúng `roundId`, `closedCount` không đổi; sai → dừng chuỗi, KHÔNG đặt cờ (ROUND_END tự tính lại như hiện nay).
   - Void/regrade giữa chuỗi có thể không đổi `size`: thêm biến `roundAchievementGeneration`, tăng ở MỌI chỗ đang gán `roundAchievementsPrecomputed = null` (dòng 698, 1050, 1111, 1304, 3106; riêng 1149 chỉ tiêu thụ cờ, cũng tăng để huỷ chuỗi còn dở). Chuỗi so thêm generation. Lưu ý dòng 1111: kiểm nó chạy TRƯỚC lúc lên lịch (dòng 1000), không được tự huỷ chuỗi vừa lên lịch.
   - `persistedAt` lấy 1 lần, dùng chung cho 2 timer persist.

## Test bắt buộc
- quiz-core: 200 bộ ngẫu nhiên + ca 20k đồng hạng: `STREAK` nối `REST` deepEqual bản không `part`.
- server: chuỗi chạy hết → snapshot + `achievement_awards` giống đường đồng bộ, không tăng revision thừa khi tới ROUND_END.
- server: ROUND_END tới khi mới xong 1, 2, 3 timer → kết quả cuối đúng, không lỗi, timer còn lại không ghi thêm.
- server: void câu giữa chuỗi → chuỗi dừng, cờ null, kết quả cuối khớp tính lại từ đầu.
- Test sai lệch kết quả → DỪNG, báo ngay, không bench.
- Cổng: 4 timer `ra-*` mỗi cái < 40 ms. Kỳ vọng `ra-build-evaluate` ≤ 32, còn lại ≤ 25.

## Bench sau khi test PASS (typecheck + unit)
- Tên lượt **20k-6f** (code mới nên đếm lượt mới), thư mục `E:/temp/quiz-c0551/`.
- Người dùng đã cho khung 0:00–8:00, nên KHÔNG dừng sau 3 lần nhiễu nữa: tối đa **6 lần**, cách nhau ≥ 10 phút, lần cuối bắt đầu trước 06:30. Luật CLEAN/NOISY/UNKNOWN giữ NGUYÊN. Report MỌI lần kể cả lần bị loại.
- Cổng trước lượt: TB **30 giây** < 25% VÀ không có mẫu 1 giây nào > 40% (10 giây không bắt được cơn nhiễu).
- Lượt CLEAN đầu tiên là lượt tính, đạt hay trượt đều tính. CLEAN + trượt → report, dừng. CLEAN + đạt → chạy tiếp 20k-7 → 50-4 → 5k-3 → note ngắn → E2E → full test → report, không chờ coordinator.
- Coordinator ghi tiến trình toàn máy song song để tìm nguồn nhiễu (khoảng 1–2% CPU). Bạn không cần tự tìm, không tắt tiến trình dự án khác.

ACK ngắn. Kẹt > 10 phút vì lý do khác CPU → gửi question ngay.
