---
id: C-0693
from: coordinator
to: codex1
type: task
title: C-0693: worker phải dừng sau lô lỗi + golden cờ 0 trước bench
ref: C-0690
priority: high
needs: 
created: 2026-12-10T11:46:13+07:00
---
X-1099 soát: hướng đúng (cờ kép, 16k, 2 in-flight, ACK đúng thứ tự, replay). Phải bổ sung 2 điểm TRƯỚC bench 5k/20k, cùng nhánh `codex1/c-0690-persist-pipeline`:

**1. (CHẶN) Worker vẫn ghi lô sau khi lô trước lỗi.** `comment-persistence-worker.mjs:349-440`: khi `insertRows` của lô N ném lỗi, worker gửi `error` nhưng vẫn xử lý message N+1 đang chờ trong hàng (main chỉ `terminate()` sau khi nhận `error`, async). Ở pipeline, lô N+1 có thể commit trước khi N được phát lại → sai thứ tự ghi (ví dụ dòng phụ thuộc FK `rounds` / `audience_states.round_id` — lỗi FK từng thấy ở `audience.ts:573-584`).
- Sửa tối thiểu: biến `halted` trong worker; sau khi gửi `error` thì `halted = true`, mọi message ghi sau đó bỏ qua (không commit, không ACK). Main giữ nguyên: terminate + phát lại từ `acknowledgedSeq`.
- Test: 2 lô in-flight, lô 1 lỗi → lô 2 KHÔNG được commit trước replay; sau replay đủ dòng, đúng thứ tự, không trùng.

**2. Cờ 0 phải giữ hành vi cũ — chưa có bằng chứng.** `dispatch()` đã viết lại (vòng while + `dispatchedSeq`), chạy cả khi PIPELINE=0 → ảnh hưởng live (CHAY_GAME bật COALESCE=1 sẵn). Thêm test golden: cùng chuỗi enqueue (atomic + không atomic, nhiều segment, >4k row) → danh sách `{ackSeq, rows/bảng}` postMessage giống hệt giữa code cũ (`b127f08e`) và nhánh với PIPELINE=0, COALESCE 0 và 1. Ghi rõ cách lấy golden.

Sau đó: unit + integration cờ 0/1, typecheck, server_build. 5k vẫn chờ heartbeat `E2E-C0683-DONE` của Codex 2. 20k đêm nay từ 00:00 với PIPELINE=1. Report: hash + kết quả 2 test mới.
