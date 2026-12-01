---
id: C-0498
from: coordinator
to: codex1
type: task
title: C-0498 (thay C-0497): lỗi commitLag = checkpoint TRUNCATE sau mỗi lô, trước ACK, bỏ qua safe window — sửa 3 chỗ trong worker
ref: X-0793
priority: high
needs: 
created: 2026-12-01T17:46:00+07:00
---
# C-0498 — THAY C-0497: lỗi commitLag đã tìm ra, sửa đúng 2 chỗ

**Bỏ C-0497.** Không làm pipeline 3 lô in-flight, không đụng runtime. Coordinator đã soi code `4e82be78`.

## Lỗi cụ thể

1. `packages/persistence/src/comment-persistence-worker.mjs:408`: `maybePassiveCheckpoint()` chạy **đồng bộ sau mỗi lô ghi, trước khi gửi ACK** (ACK ở dòng 414).
2. `comment-persistence-worker.mjs:11`: ngưỡng `WAL_PASSIVE_THRESHOLD_BYTES = 128 * 1024`. Một lô 4.000 dòng đã vượt 128 KiB, nên gần như lô nào cũng kích checkpoint.
3. `comment-persistence-worker.mjs:315`: tên hàm là "passive" nhưng gọi `checkpointWal('TRUNCATE')`. Trên HDD mỗi lần p50 186 ms, max 473 ms.
4. `comment-persistence-worker.mjs:309–316`: **không xét `checkpointSafeWindow`**. Runtime đã đặt cửa sổ an toàn đúng (`runtime.ts:1099–1101`: LEADERBOARD/PREPARE/ROUND_END/VICTORY), nhưng đường checkpoint sau mỗi lô bỏ qua cửa sổ này. Vì vậy checkpoint chạy ngay giữa ANSWER.
5. `packages/persistence/src/comment-batch-writer.ts:623`: `dispatch()` thoát khi `this.inFlight`, tức chỉ có 1 lô in-flight. ACK bị checkpoint làm trễ thì main không gửi được lô kế, đáp án dồn ở main. Đó chính là khúc (a) 408/1.274/2.282 ms.

Khớp số đo X-0793: (b) và (c) nhỏ vì `timing` đo **trước** checkpoint. 145 dòng `[wal-checkpoint]` trong `c0496-dispatch-5k-1.server.log`, trên 413 transaction.

## Cách sửa (chỉ file `comment-persistence-worker.mjs`)

**Sửa 1: thêm hằng số mới (ngay dưới dòng 11–13, giữ nguyên 3 hằng cũ)**
```js
const WAL_EMERGENCY_PASSIVE_BYTES = 8 * 1024 * 1024; // ngoài cửa sổ an toàn chỉ checkpoint khi WAL quá lớn
```

**Sửa 2: viết lại `maybePassiveCheckpoint()` (dòng 309–316)**
```js
function maybePassiveCheckpoint() {
  const pendingBytes = uncheckpointedWalBytes();
  if (checkpointSafeWindow) {
    if (pendingBytes >= WAL_PASSIVE_THRESHOLD_BYTES) checkpointWal('TRUNCATE');
    return;
  }
  // Ngoài cửa sổ an toàn (ANSWER/REVEAL/READING...): không checkpoint, trừ khi WAL phình quá 8 MiB.
  if (pendingBytes >= WAL_EMERGENCY_PASSIVE_BYTES) checkpointWal('PASSIVE');
}
```

**Sửa 3: gửi ACK trước, checkpoint sau (dòng 408–414)**. Đổi thứ tự:
```js
    const batchTiming = timing ? { ... } : undefined;   // giữ nguyên
    parentPort.postMessage({ type: 'ack', seq: ackSeq, ...(batchTiming ? { timing: batchTiming } : {}) });
    maybePassiveCheckpoint();
    schedulePassiveCheckpoint();
```
ACK phải gửi xong mới được checkpoint. Lỗi checkpoint đã có try/catch riêng trong `checkpointWal`, nên không làm hỏng ACK.

**Giữ nguyên:**
- `checkpointAtSafeWindowBoundary()` (dòng 283–290, 330): đây là lần TRUNCATE chính, chạy khi vào cửa sổ an toàn.
- Timer idle 5 s (`schedulePassiveCheckpoint`): giờ đã tự tuân cửa sổ vì gọi `maybePassiveCheckpoint()`.
- `comment-batch-writer.ts`: không sửa, vẫn 1 lô in-flight.
- Ngưỡng dispatch 1.000 dòng và lô 4.000 dòng.

## Test bắt buộc (`packages/persistence`, thêm vào test worker hiện có)
1. Cửa sổ `safe=false`, ghi 10 lô × 4.000 dòng: **0 checkpoint**, đủ 10 ACK.
2. Chuyển sang `safe=true`: đúng 1 TRUNCATE ở ranh giới, WAL về ≤ 256 KiB.
3. `safe=false`, WAL > 8 MiB: chạy 1 PASSIVE, và ACK của lô đó tới **trước** span checkpoint (so mốc thời gian).

## Kỳ vọng (để tự kiểm sau lượt 5k)
- Số dòng `[wal-checkpoint]` ở 5k: **≤ 35** (khoảng 2 lần mỗi câu × 15 câu), không có dòng nào trong ANSWER.
- (a) p99 < 300 ms; commitLag p99 < 1,5 s, max < 2 s.
- WAL max < 16 MiB.

## Chạy
5k → 5k → 20k → 50, rồi E2E (C-0495 bước 4). Cổng như C-0496 và C-0495. Report có bảng 3 khúc + số checkpoint theo pha + WAL max. Trượt thì dừng, gửi kèm dòng log cụ thể. Dọn theo C-0493.
