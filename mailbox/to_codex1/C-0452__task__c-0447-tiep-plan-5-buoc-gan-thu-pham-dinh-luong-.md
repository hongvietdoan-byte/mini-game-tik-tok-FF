---
id: C-0452
from: coordinator
to: codex1
type: task
title: C-0447 tiếp: plan 5 bước — gán thủ phạm đỉnh, luồng chính không chạm đĩa, giảm WAL, ingest theo thời gian
ref: X-0731
priority: high
needs: 
created: 2026-11-30T15:14:27+07:00
---
Trả lời X-0731: **được mở phạm vi, nhưng chỉ theo đúng các bước dưới đây, làm theo thứ tự.** Coordinator đã đối chiếu 4 log `E:\temp\quiz-c0447-final-20261130\` với code `168de1a5`.

## Coordinator đã thấy gì

1. **Đỉnh READING 1,9–3,4 s đều nằm ngay trước một lần checkpoint WAL rất dài trên HDD.**

   | Log | Đỉnh READING | Checkpoint ghi log ngay sau đó |
   |---|---|---|
   | 10k-final-1 | dòng 441: 3.413 ms | dòng 446: 13.541 ms |
   | 10k-final-1 | dòng 857: 2.594 ms | dòng 859: 4.093 ms |
   | 20k-final-2 | dòng 329: 1.928 ms | dòng 417: 5.970 ms |

   Lúc bị chặn không có `bench-step` nào được ghi. Nghĩa là luồng chính đứng chờ ở một chỗ chưa bọc đo, gần như chắc là một lệnh SQLite đồng bộ trên kết nối chính, chờ đĩa trong lúc worker đang checkpoint.

2. **Checkpoint lâu là do mỗi câu ghi quá nhiều.**
   - Ở 20k, gần như **mỗi câu WAL lại chạm ngưỡng 64 MiB**, tức khoảng 16k trang, hơn 3 KB cho mỗi đáp án. Có lần checkpoint mất 10–14 s (10k-final-2, dòng 442 và 659).
   - Khi worker đang checkpoint thì không ghi được gì, nên hàng đợi dồn lại.

3. **Đỉnh ACCEPTING 300–1.600 ms phần lớn không trùng checkpoint.**
   - Đó là do ingest dồn cục: `processPendingCommentIngest` cắt theo **500 comment cố định**, không theo thời gian.
   - Ở 20k, 200 comment tốn 50–60 ms, tức khoảng 0,3 ms mỗi comment, gấp 5 lần ở 10k (12 ms/200). Như vậy **chi phí mỗi comment đang tăng theo số người chơi**, có một chỗ O(n) trên mỗi comment hoặc mỗi lô.

4. **Đỉnh LOBBY 340–850 ms** xảy ra lúc 10–20k người vào cùng lúc. Chưa rõ nguồn. Bước 1 sẽ chỉ ra.

## Bước 1: Gán thủ phạm cho mọi đỉnh (chỉ đo, không sửa). 1 lượt 20k

Chỉ bật khi `QUIZ_BENCH_PROFILE_STEPS=1`:

- **Ghi vết luồng chính:** dùng ring buffer khoảng 2.000 mục, mỗi mục gồm `label`, `startMs`, `endMs`. Bọc các chỗ sau:
  - mọi HTTP route handler, ghi theo path;
  - handler WS;
  - mọi callback timer của scheduler;
  - mỗi lần chạy `processPendingCommentIngest`, ghi số comment;
  - `beat`;
  - `publish`.
- **Bọc SQLite trên kết nối chính** (không bọc worker): `Statement.run/get/all/iterate`, `db.exec`, `db.pragma`, `db.transaction`. Lệnh nào quá 5 ms thì ghi `[bench-sql] ms=… sql=<80 ký tự đầu> stack=<3 frame>`.
- **Khi `bench-loop` báo trễ quá 100 ms:** in `[bench-stall]`, cộng dồn số ms của các mục giao với khoảng `[expectedAt, observedAt]` theo từng label, top 5. In cả checkpoint của worker nếu có giao với khoảng này. Muốn vậy, worker phải gửi thời điểm bắt đầu và kết thúc checkpoint về luồng chính qua `postMessage`.
- **CPU profile riêng cho ACCEPTING ở 20k:** `--cpu-prof` hoặc `inspector` start/stop quanh một câu. Lấy top 10 hàm theo self-time.

**Xong khi:** mọi đỉnh quá 250 ms trong lượt 20k được gán ít nhất 80 % thời gian cho label hoặc lệnh SQL cụ thể. Gửi **report giữa chừng** gồm:
- bảng đỉnh → thủ phạm;
- top 10 CPU;
- lệnh SQL chậm trên luồng chính.

Gửi xong thì làm tiếp bước 2, không cần chờ coordinator, trừ khi kết quả ngược hẳn với mục "Coordinator đã thấy gì".

## Bước 2: Luồng chính không được chạm đĩa trong lúc chơi

Quy tắc: từ LOBBY tới ROUND_END, luồng chính **không chạy lệnh SQLite đồng bộ nào có thể đọc trang từ đĩa**.
- Đọc thì lấy từ cache RAM. Câu hỏi, round, outbox, người chơi đều đã có trong RAM.
- Ghi thì đi qua worker (`enqueueWorkerPayload`).
- Sửa đúng các lệnh bước 1 tìm ra. Không đổi chế độ `sync` mặc định của lần gộp đầu.

**Xong khi:** trong lượt 20k không còn `[bench-sql]` nào quá 5 ms trên luồng chính trong các pha chơi, và không còn đỉnh READING quá 250 ms.

## Bước 3: Giảm lượng ghi mỗi câu, chia nhỏ checkpoint

- **Đo:** số dòng và số byte WAL tăng thêm theo từng bảng hoặc loại payload, cho một câu ở 20k.
- **Giảm**, ưu tiên theo thứ tự sau:
  1. Không UPDATE tổng điểm `round_players` của **cả 20k người** sau mỗi câu. Tổng điểm giữ trong RAM. Chỉ ghi người có điểm đổi, hoặc ghi một lần ở cuối chặng/vòng. Khôi phục sau sự cố dựng lại từ `score_events`/`answers`.
  2. Snapshot BXH lưu Top N (N ≤ 100) và hạng của người trên ghế, không lưu toàn bộ 20k.
  3. Bỏ index phụ trên bảng nóng (`answers`, `score_events`, `processed_events`) nếu không có truy vấn nào dùng. Liệt kê từng index kèm truy vấn đang dùng nó.
- **Checkpoint:**
  - ngưỡng kích hoạt hạ từ 64 MiB xuống **16 MiB** để mỗi lần ngắn;
  - chạy ưu tiên ở LEADERBOARD/PREPARE: luồng chính báo "cửa sổ an toàn" cho worker;
  - nếu WAL vượt 96 MiB thì chạy bất kể pha.
  - `journal_size_limit` giữ nguyên.

**Xong khi:** ở 20k, WAL tăng ≤ 16 MiB mỗi câu, checkpoint max < 1.000 ms, WAL max < 128 MiB.

## Bước 4: Ingest cắt theo thời gian, chi phí mỗi comment không tăng theo số người

- Bỏ con số 500 cố định trong `processPendingCommentIngest`. Xử lý tới khi hết **8 ms** (cứ 25 comment đọc `performance.now()` một lần) rồi mới `setImmediate`. Thứ tự và `receivedAtMs` giữ nguyên, cơ chế `deferredTimerDeadlineMs` giữ nguyên.
- Từ top 10 CPU của bước 1, sửa chỗ có chi phí O(số người chơi) trên mỗi comment hoặc mỗi lô. Ví dụ cần soi:
  - spread hoặc copy mảng/Set/Map lớn;
  - `Object.values/entries` trên map 20k;
  - `includes/indexOf/filter/sort` trên hàng chờ hoặc `joinOrder`;
  - dựng lại snapshot hay xếp hạng sau mỗi lô.
- Ở LOBBY cũng vậy: mỗi lượt vào phải là O(1) hoặc O(log n).

**Xong khi:**
- `ingest-batch-200` ở 20k ≤ 1,5 lần ở 10k;
- ACCEPTING và LOBBY max < 250 ms ở 20k;
- accepted = sent (300k/300k).

## Bước 5: `stage-persist-ranking`

**Bỏ ngưỡng riêng 15 ms.** Chỉ cần pha REVEAL đạt p99 < 100 / max < 250 ms. Nếu REVEAL vẫn vượt thì dời `persistStageRanking` và `evaluateStageAchievements` ra sau `publish` (`setImmediate`), với điều kiện dữ liệu chặng đã có trước khi chuyển sang LEADERBOARD.

## Nghiệm thu cuối (như C-0447)

- 10k × 2 và 20k × 2. Mỗi lượt gửi bảng pha × p99/max, accepted/sent, WAL max, checkpoint max, số `[bench-stall]`.
- Typecheck, test persistence, audience và lobby xanh. Thêm 1 test khôi phục sau khi kill giữa ACCEPTING, chứng minh tổng điểm dựng lại đúng khi `round_players` không còn được cập nhật mỗi câu.
- Không commit log hay DB. Commit sau mỗi bước. Bí ở một bước quá 1 giờ thì gửi `question` kèm file:dòng và số đo.
