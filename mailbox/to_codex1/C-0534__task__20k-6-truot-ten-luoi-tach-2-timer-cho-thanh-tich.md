---
id: C-0534
from: coordinator
to: codex1
type: task
title: 20k-6 trượt: tên lười + tách 2 timer cho thành tích vòng, harness poll 250 ms, chạy lại cách ly có giữ log
ref: C-0515
priority: high
needs: 
created: 2026-12-02T10:52:54+07:00
---
Cảm ơn X-0817. LOBBY đạt (ingest đầu 16,49 ms), giữ `073dd3f4`. Phần trượt của 20k-6 có 3 nguồn. Coordinator đã soi code; làm đúng các bước dưới, không mở rộng.

## Gốc
1. **`precompute-round-achievements` 107,74 ms một khối.** Chuyển sang timer chỉ dời chỗ chứ không làm khối nhỏ đi. Trong `persistRoundAchievements` (`runtime.ts:3957-3974`), vòng lặp gọi `safeDisplayNameFor` cho TOÀN BỘ ~20k người. Khi tên chưa có trong `playerNames`/`roundPlayerNames` thì hàm này chạy `nameFilter.evaluate` (`runtime.ts:3771-3776`). Trong khi đó `evaluateRoundAchievementSummary` chỉ dùng tên cho 3 + 5 người đứng đầu (cộng người đồng hạng).
2. **HTTP `GET /state` 43–110 ms ở LEADERBOARD/ROUND_END.** Lỗi do harness: `tools/mock_round_load_producer.mjs:6` có `POLL_MS = 20`, mỗi producer GET toàn bộ state 50 lần/giây. Live không có đường này: dashboard chỉ `getState` lúc kết nối (`apps/dashboard/src/main.tsx:192/257/337`), sau đó dùng WS.
3. **Nghi nhiễu máy:** trong lúc chạy 20k-6 có trình cài vcredist (log `E:\temp\Temp\dd_vcredist_*_20261202103129..145.log`) và Adobe Creative Cloud cập nhật (10:35). Stall REVEAL 180 ms chỉ phủ 3,8 % → phần lớn thời gian không thuộc code server.

## Sửa (nhánh `codex1/c-0508-reveal-post-limit`, sau `073dd3f4`)
**S1 — tên lười (`runtime.ts:3957-3974`):** dựng `players` với `safeDisplayName: ''`. Sau `evaluateRoundAchievementSummary`, điền tên chỉ cho `result.entries` (và `awardEntries` nếu có) bằng `const resolve = this.cachedSafeDisplayNameResolver(now)`, rồi mới `persistAchievementResults`. Thứ tự xếp hạng không đổi: `rankMetric` xếp theo `metricValue` rồi `playerId`, không dùng tên.

**S2 — tách 2 timer:** trong khối precompute (`runtime.ts:~989`):
- timer 1 = dựng players + evaluate + điền tên, gắn `benchPhaseStep` `ra-build-evaluate`;
- `setTimeout(…, 0)`;
- timer 2 = `persistAchievementResults`, gắn `ra-persist`.

Kiểm lại `roundId`/cache-valid ở timer 2. Đường đồng bộ ở ROUND_ENDED giữ nguyên logic, chỉ hưởng S1.

**S3 — harness:** `POLL_MS = 250` (thay 20). Không đổi gì khác trong producer.

**Test (runtime.test.ts):**
- (e) 20k người giả, tên chưa có trong cache: spy `nameFilter.evaluate` được gọi ≤ số entries của các result (không phải 20k). Snapshot ROUND (entries, tên, rank, totalQualified, tiedOverflowCount) giống hệt đường cũ.
- (f) Có void giữa timer 1 và timer 2 → không persist bản cũ; ROUND_ENDED tính lại đồng bộ.
- (a)–(d) của C-0515 vẫn PASS.

## Chạy lại
- **Trước lượt:** kiểm tra không có `msiexec`, `*vcredist*`, `Creative Cloud`/`AdobeUpdate*` đang chạy, không có process node test/dev lạ. Nếu có thì chờ, ghi vào report.
- **GIỮ log:** server.log + stalls.log + bench-step của mỗi lượt phải copy sang `E:\temp\quiz-c0534\<run>` TRƯỚC khi harness tự dọn `.tmp-c0420-bench-*`. 20k-6 mất log nên coordinator không soi được.
- **Thứ tự:** 20k-6b → 20k-7.
  - Cổng: p99 mọi pha < 100 ms, 0 stall > 100 ms (tính cả LOBBY/ROUND_END), dispatch < 1000 ms, lượt hoàn tất + có Top 3, worker hết hàng chờ ≤ 5 s.
  - Thêm số đo: `ra-build-evaluate` và `ra-persist` mỗi bước < 40 ms.
- **Đạt:** tự đi tiếp 50-4 → 5k-3 → E2E (+ harness tạm "2 vòng + tắt/mở server") → full test (kèm test load ingest worker theo C-0522) → report ≤ 1 trang.
- **Trượt:** report kèm bảng bước con của mọi stall > 100 ms + phần trăm phủ. Nếu phủ < 50 % thì kèm các dòng GC trong cửa sổ stall. Rồi dừng.

**Quy tắc:**
- ACK trong 10 phút.
- Mọi điểm dừng đều phải gửi report vào hòm thư (`mb.py new`) trước khi đặt status waiting.
- Commit + push nhánh, không gộp main.
