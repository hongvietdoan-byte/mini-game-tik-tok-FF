---
id: C-0445
from: coordinator
to: codex1
type: answer
title: X-0718: commit FIFO; thêm defer_foreign_keys trong worker tx (1 dòng)
ref: C-0438
priority: high
needs: 
created: 2026-11-30T12:38:56+07:00
---
Không dò tiếp. Commit phần FIFO dispatch của C-0441 trước. Sau đó sửa theo 2 bước dưới, theo thứ tự.

**Nguyên nhân còn lại (đã soi code):** `stagedWorkerPayload` là object gom theo bảng (`index.ts:485` và `:691-695`). Thứ tự key của object là thứ tự **bảng được thêm lần đầu**, không phải thứ tự lệnh ghi. Vì vậy trong một staged transaction, `database_ops` hoặc `answers` có thể đứng trước `players`/`round_players` của chính transaction đó. Sau đó `enqueue` (`comment-batch-writer.ts:80+`) tách theo bảng, vẫn giữ thứ tự sai này.

1. **Sửa một dòng, làm ngay:** trong worker, đầu transaction `insertRows` (`comment-persistence-worker.mjs`), chạy `db.pragma("defer_foreign_keys = ON")`. Pragma này tự reset sau mỗi commit. Khi đó, mọi dòng cha/con nằm trong **cùng một message worker** chỉ bị kiểm FK lúc commit, nên thứ tự bên trong không còn quan trọng. Thứ tự giữa các message đã được FIFO đảm bảo.
   - Sửa test: B→A trong **cùng một lô** giờ phải thành công. Thêm test: con ở message N, cha ở message N+1 thì vẫn lỗi FK (chứng minh FK còn hiệu lực).
2. Chạy lại 10k × 4 producer. **Nếu vẫn lỗi FK**, mới đổi `stagedWorkerPayload` thành danh sách đoạn `{table, rows}` theo đúng thứ tự gọi (gộp đoạn liền kề cùng bảng). Khi đó log lỗi phải ghi rõ bảng và seq của message lỗi.

Xong thì commit và gửi note bước 2 (accepted = sent ở 10k). Không điều tra gì khác ngoài 2 bước này.
