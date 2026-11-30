---
id: C-0447
from: coordinator
to: codex1
type: task
title: Bước 3 mở rộng A–G: audience state 20k là nghi phạm chính (LOBBY/ANSWER/WAL)
ref: C-0438
priority: high
needs: 
created: 2026-11-30T13:46:00+07:00
---
Trả lời X-0722: **mở rộng phạm vi theo đúng danh sách dưới đây, thay cho danh sách cũ của bước 3.** Coordinator đã soi code và thấy một nguyên nhân chung cho cả LOBBY, ANSWER và WAL 439 MiB. Làm theo thứ tự A→G, mỗi mục có tiêu chí xong. Commit sau mỗi mục.

## A. Profile phủ mọi pha, chỉ 1 lượt 20k
Hiện tại `phaseProfile` chỉ bật cho REVEAL và LEADERBOARD (`runtime.ts:740`), nên chưa biết LOBBY 1.022 ms và ANSWER 1.451 ms nằm ở đâu.
- Bật `benchPhaseStep` cho mọi pha.
- Bọc thêm 3 chỗ:
  - `ingestBatch`: ghi cỡ lô và ms;
  - `audience.flush`: ghi số byte JSON và ms;
  - `beat()` (`runtime.ts:2164`).
- **Xong khi:** có bảng top 5 bước cho LOBBY và ANSWER.

## B. Lưu trạng thái khán giả gọn lại (nghi phạm số 1)
`AudienceManager.flush` (`audience.ts:471`) chạy `saveAudienceState`, tức `JSON.stringify` toàn bộ `AudienceState` trên luồng chính. Trong đó có `queue`, `joinOrder` và `lastActiveAt` của **cả 20k người**, nhiều MB mỗi lần. Hàm này chạy ở mọi lần chuyển trạng thái và **mỗi nhịp `beat()`** (`runtime.ts:2168`), mà `dirty` gần như luôn bật vì người chơi liên tục vào hàng chờ. Gần như chắc chắn đây là nguồn chính của WAL 439 MiB và của các đỉnh LOBBY/ANSWER.

Sửa:
- Chỉ lưu `{ rotationId, seats }`, cỡ 30 ghế, vài KB.
- Khi khôi phục, dựng lại `joinOrder`/`queue` từ `round_players` theo `joined_at_ms`, và đặt `lastActiveAt = joined_at_ms`.
- `beat()` chỉ flush khi **ghế** đổi, hoặc tối đa 10 s một lần.

**Xong khi:**
- `audience.flush` < 2 ms và < 16 KB ở 20k;
- test khôi phục: kill giữa LOBBY và giữa ANSWER, khởi động lại thì 30 ghế giữ đúng người, hàng chờ đủ người, không ai vừa ngồi ghế vừa nằm trong hàng chờ.

## C. Chia nhỏ ingest
- `ingestBatch` xử lý tối đa **500 comment mỗi lần**, rồi nhường event loop bằng `setImmediate`.
- Comment vẫn được chấm theo `receivedAtMs` gốc, nên chia nhỏ không làm đổi điểm hay deadline.
- Bench gửi lô ≤ 200 comment mỗi request, giống connector TikTok. Lô lớn hơn chỉ tạo đỉnh giả.

**Xong khi:** ANSWER max < 250 ms ở 20k và accepted = sent.

## D. WAL
- Đặt `PRAGMA journal_size_limit = 67108864` trên **cả 2 kết nối**. Không đặt thì file WAL không bao giờ co lại, kể cả sau checkpoint.
- Đo lại sau B.

**Xong khi:** WAL max < 128 MiB.

## E. `stage-persist-ranking` 44 ms (được phép sửa)
- `achievementEvaluationInput` (`runtime.ts:3358`) và `persistStageRanking` duyệt trực tiếp `roundAnswersByQuestion`/`roundLedgerRowsByQuestion` bằng vòng lặp.
- Không `flatMap` hay spread mảng trăm nghìn phần tử.

**Xong khi:** < 15 ms ở 20k.

## F. Cảnh báo "Missing character assignment repaired before public snapshot" (152 lần ở 20k)
Đây là lỗi đúng/sai, không phải hiệu năng.
- Tìm đường gán nhân vật bị bỏ sót, nghi ở nhánh `pendingCommentBatch.roundId !== roundId` trong `assignCharacter` (`index.ts:1019`), và ở cache `cachedWorkerCharacters` khi đổi vòng.
- Bí quá 1 giờ thì gửi `question` kèm log 3 trường hợp cụ thể (playerId đã ẩn, pha, đường gọi).

**Xong khi:** 0 cảnh báo ở 10k và 20k.

## G. Lỗi 409 khi dọn bench
Lỗi `STALE_STATE_VERSION` 409 lúc dọn bench là lỗi của harness: harness phải đọc lại `stateVersion` rồi thử lại tối đa 3 lần. Không sửa server.

## Sau A–G
- Chạy 10k × 2 và 20k × 2, mỗi lượt gửi 1 bảng pha × p99/max như X-0722.
- Đạt p99 < 100 / max < 250 ở mọi pha thì sang bước 4 (danh sách nghiệm thu C-0438 + WAL).
- Pha nào còn vượt thì gửi top 5 bước của pha đó. Coordinator sẽ chốt tiếp, không tự mở rộng phạm vi.
