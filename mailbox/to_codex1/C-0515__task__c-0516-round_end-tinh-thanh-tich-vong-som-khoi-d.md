---
id: C-0515
from: coordinator
to: codex1
type: task
title: C-0516: ROUND_END tính thành tích vòng sớm + khởi động sẵn ingest LOBBY; chạy lại 20k-6/7
ref: C-0512
priority: high
needs: 
created: 2026-12-02T00:47:52+07:00
---
Cảm ơn X-0815. Coordinator đã đọc log của cả hai lượt. Các thư mục `.data` của 20k-3/4/5 coordinator đã xoá giúp.

**REVEAL đã đạt** (20k-5: p99 70,96 / max 78,16; transaction 38–79 ms). Giữ commit `42f7b733`. Còn 2 chỗ đứng khác, nguyên nhân đã rõ:

1. **ROUND_END 117 ms** (`20k-5/...server.log:24361`): `persist-round-achievements` 77,55 ms chạy đồng bộ trong transaction ROUND_ENDED (`runtime.ts:1079` → `persistRoundAchievements` `runtime.ts:3869`). Cùng kiểu lỗi stage trước đây.
2. **LOBBY 226 ms** (`20k-4/...server.log:37-41`): lô ingest ĐẦU TIÊN của phiên, `ingest-batch-25` = 226,21 ms (ở 20k-5 lô này = 68,40 ms). Các lô sau 8–9 ms. Không có bước con nào ≥ 2 ms → đây là chi phí khởi động lạnh (JIT, nạp/biên dịch lần đầu), không phải tải. Các stall LOBBY 109–178 ms sau đó chỉ phủ 38–48 %, và dispatch 1023 ms cùng lượt → coi 20k-4 là lượt bị nhiễu khởi động. Không sửa riêng các stall đó.

## Phần A — ROUND_END: tính thành tích vòng sớm, ở câu cuối (code)
Trên nhánh `codex1/c-0508-reveal-post-limit`, sau `42f7b733`:
1. Thêm field `private roundAchievementsPrecomputed: { roundId: string; closedCount: number } | null = null;`. Reset về `null` ở mọi chỗ đang đặt `roundAchievementCacheValid = false` (`runtime.ts:654, 1047, 1239`) và khi tạo vòng mới.
2. Trong `apply()`, ngay sau vòng lặp `finalizedStageWork` (khối `setTimeout(persistStage, 0)` ~`runtime.ts:937-951`): nếu `benchmarkRoute` và trong `res.events` có `QUESTION_CLOSED` của câu CUỐI vòng (`questionInstanceId === round.questionInstanceIds.at(-1)`), thì lên lịch một timer RIÊNG (không gộp chung timer stage):
```ts
setTimeout(() => this.safe(() => this.benchPhaseStep(phaseProfile, 'precompute-round-achievements', () => {
  if (!this.roundAchievementCacheValid || this.engine.round?.roundId !== roundId) return;
  this.persistRoundAchievements(roundId, this.scheduler.now());
  this.roundAchievementsPrecomputed = { roundId, closedCount: this.roundAchievementClosedQuestions.size };
})), 0);
```
3. Ở `ROUND_ENDED` (`runtime.ts:1079`): bỏ qua `persistRoundAchievements` nếu `roundAchievementsPrecomputed?.roundId === e.roundId && closedCount === this.roundAchievementClosedQuestions.size && this.roundAchievementCacheValid`. Ngược lại chạy như cũ (đường dự phòng đồng bộ, ví dụ khi có void sau REVEAL). Nhánh không phải benchmarkRoute giữ nguyên hoàn toàn.
4. `achievementSnapshotsForPublic(...'ROUND'...)` chỉ được đọc ở ROUND_END/VICTORY (`runtime.ts:4169`), nên tính trước KHÔNG làm lộ thành tích sớm lên overlay. Nếu bạn thấy chỗ khác có đọc snapshot scope ROUND trước ROUND_END thì DỪNG và báo.

**Test (runtime.test.ts):**
- (a) Worker route: sau REVEAL câu cuối + `await` 5 ms → snapshot ROUND đã có. Khi apply tới ROUND_END, `saveAchievementSnapshot` không bị gọi lại cho scope ROUND (spy). Payload ROUND_END có đủ thành tích, khớp với đường đồng bộ.
- (b) Void câu sau khi đã tính trước → ROUND_ENDED tính lại đồng bộ, kết quả đúng như đường cũ.
- (c) Phát REVEAL câu cuối → public snapshot chưa có thành tích ROUND.
- (d) Tắt/mở server giữa lúc đã tính trước và ROUND_END (khôi phục ở `runtime.ts:715-724` nạp lại snapshot ROUND) → ROUND_ENDED tính lại đồng bộ, không nhân đôi bản ghi thành tích, payload đúng.

## Phần B — LOBBY: khởi động sẵn đường ingest (đo trước, rồi sửa)
1. **Đo (5k, 1 lượt, nhanh):** chạy server với `node --cpu-prof --cpu-prof-dir=E:/temp/quiz-c0516/cpuprof`, chỉ cần tới hết LOBBY. Bằng `tools/` sẵn có, hoặc 1 script tạm NGOÀI repo, liệt kê top 10 hàm theo self-time trong cửa sổ của `ingest-batch-25` đầu tiên (lấy mốc từ log).
2. **Sửa:** thêm `warmIngestPath()` gọi 1 lần khi runtime khởi tạo/khi server sẵn sàng (TRƯỚC khi mở LOBBY, chạy ở mọi chế độ, live cũng hưởng lợi). Nó chạy khô đúng các hàm nóng tìm được ở bước 1 với dữ liệu giả không ghi DB. Ví dụ: `nameFilter.evaluate` trên 1 tên mẫu, chuẩn bị (prepare) các statement ingest, parse comment mẫu. KHÔNG ghi bản ghi giả vào DB, KHÔNG phát gì ra overlay.
3. **Tiêu chí:** ở 20k, `ingest-batch-25` đầu tiên < 30 ms. Nếu bước 1 cho thấy hàm nóng không làm khô được (chỉ ghi DB mới nóng) → gửi top 10 rồi DỪNG.

**Test:** unit cho `warmIngestPath`: không tạo player/comment/audience nào, không emit; gọi 2 lần vẫn an toàn.

## Chạy lại (cách ly như C-0512: kiểm tiến trình node trước mỗi lượt, có tiến trình test/dev lạ thì chờ)
20k-6 → 20k-7. **Đạt** = cả hai: p99 mọi pha < 100 ms, 0 stall > 100 ms (TÍNH CẢ LOBBY), dispatch < 1000 ms. Đạt thì tự đi tiếp: 50-4 → 5k-3 → E2E (junction assets-local + build:web) + harness tạm ngoài tests/e2e "2 vòng liên tiếp + tắt/mở server" (không commit) → full test → report ≤ 1 trang. Trượt → bảng bước con của stall + DỪNG.

Commit + push nhánh, không gộp main. Dọn `.data` bằng `cmd /c rmdir /s /q <đường dẫn>`. Nếu vẫn bị chặn thì ghi đường dẫn vào report, coordinator sẽ xoá.
