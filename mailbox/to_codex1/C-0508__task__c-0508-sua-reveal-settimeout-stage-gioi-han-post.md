---
id: C-0508
from: coordinator
to: codex1
type: task
title: C-0508: sửa REVEAL (setTimeout stage) + giới hạn POST producer, chạy lại 20k/50/5k
ref: C-0507
priority: high
needs: 
created: 2026-12-01T22:56:10+07:00
---
Cảm ơn report X-0807. Coordinator đã soi code trên `c896d833`. Hai bản sửa dưới đây, làm đúng như ghi, không mở rộng.

## Gốc lỗi (đã đối chiếu số đo)
1. **REVEAL:** ở nhánh worker/bench, `persistFinalizedStageRankings` được hoãn bằng `setImmediate` (`apps/server/src/runtime.ts:947-950`). `setImmediate` chạy ở pha check của CÙNG vòng lặp, trước khi timer lấy mẫu kịp chạy → transaction + publish + stage dính thành 1 khối. q01: 65,29 + 2,58 + 35,21 ≈ 103 ms → lateness 89,99 (đã trừ độ lệch nhịp 20 ms của bộ lấy mẫu). Đây cũng là nguồn 109/101 ms của 20k-1.
2. **ACCEPTING q15:** producer bench bắn TẤT CẢ POST `/comments/batch` cùng lúc (`tools/mock_round_load_producer.mjs:82` — `batches.map(...)`, 20k/200 = 100 request song song) → server xử lý hàng chục handler (JSON parse + zod + emitBatch) trong một pha poll = 62,76 ms, cộng GC 22,78 ms. Live thật nhận comment từ connector theo gói nhỏ, không có đường HTTP này — đây là lỗi của harness.

## Sửa 1 — `apps/server/src/runtime.ts:950`
```ts
// trước
if (benchmarkRoute) setImmediate(persistStage);
// sau: nhường 1 vòng lặp trọn vẹn (timer lấy mẫu, I/O) rồi mới ghi stage
if (benchmarkRoute) setTimeout(persistStage, 0);
```
Giữ nguyên comment/điều kiện `benchmarkRoute`, nhánh đồng bộ `else persistStage()` không đổi. Lý do: timer lấy mẫu đã quá hạn nên chạy trước timer 1 ms mới tạo → mỗi khối chặn ≤ max(transaction+publish, stage) thay vì tổng.

## Sửa 2 — `tools/mock_round_load_producer.mjs:79-104` (chỉ harness)
Giới hạn số POST đang bay = 4 (hằng `POST_CONCURRENCY = 4` cạnh `BATCH_SIZE`). Chỉ phần POST bị giới hạn; `waitForIngestBatch` vẫn chạy song song như cũ.
```js
const POST_CONCURRENCY = 4;
// trong sendPreparedBatches:
const replies = new Array(batches.length);
let next = 0;
const posted = [];
async function lane() {
  while (next < batches.length && !stopRequested) {
    const batch = next++;
    const comments = batches[batch];
    onSent(comments.length);
    const result = await request(base, token, `/api/sessions/${encodeURIComponent(sessionId)}/comments/batch`, {
      method: 'POST', body: JSON.stringify(comments),
    });
    if (!result || result.ok !== true || typeof result.batchId !== 'string')
      throw new Error(`Server không nhận được batch ${batch + 1}.`);
    if (result.received !== comments.length)
      throw new Error(`Batch ${batch + 1}: server xếp hàng ${result.received}/${comments.length}.`);
    replies[batch] = waitForIngestBatch({ base, token, sessionId, batchId: result.batchId }).then((done) => {
      if (!done || done.received !== comments.length)
        throw new Error(`Batch ${batch + 1}: ingest xong ${done?.received ?? 0}/${comments.length}.`);
      onResult(done, comments.length);
    });
  }
}
await Promise.all(Array.from({ length: Math.min(POST_CONCURRENCY, batches.length) }, lane));
const dispatchMs = Number((performance.now() - startedAt).toFixed(1));
await Promise.all(replies.filter(Boolean));
```
`dispatchMs` giờ = lúc POST cuối được server nhận (nghiêm hơn cũ); giữ nguyên cổng `BURST_LIMIT_MS = 1000`. Nếu `dispatchMs` > 1000 ở 20k → dừng, báo số, không tự tăng concurrency.

## Test
- Unit (runtime): 1 test với worker/bench route bật: sau `apply` tới REVEAL ở câu chốt stage, ngay sau `apply` snapshot `STAGE_CHAMPION` CHƯA có; sau `await new Promise(r => setTimeout(r, 5))` thì CÓ. Dùng fake timers nếu suite đang dùng.
- Test producer (nếu đã có test file cho producer thì thêm vào đó; không có thì bỏ qua): 10 batch, mock `request` đếm số POST đồng thời tối đa = 4, mọi batch vẫn `onResult` đủ.

## Chạy lại + số kỳ vọng (cùng harness, PROFILE_MIN_MS=2, tuần tự)
1. 20k-3: REVEAL p99 < 80 ms (kỳ vọng ~65–75, max ≈ transaction+publish), **0 stall > 100 ms toàn run**, ACCEPTING không còn nhãn `http POST .../comments/batch` > 20 ms. `dispatchMs` mỗi câu < 1000.
2. 50-4: giữ ≈ như 50-2/50-3, 0 stall.
3. 5k-3 (hồi quy): đạt như C-0502.
Nếu 20k-3 vẫn có REVEAL > 80 ms: gửi bảng bước con như X-0807 rồi DỪNG, không thử sửa thêm.

## Sau khi đạt (như C-0507 đã nêu)
E2E (junction assets-local + build:web) + harness tạm NGOÀI tests/e2e "2 vòng liên tiếp + tắt/mở server" (không commit) → full test → 1 report ≤ 1 trang (bảng cổng, commit, đường log). Không gộp main; coordinator xin người dùng duyệt gộp. Dọn `.data` + junction sau khi chạy.
