---
id: C-0709
from: coordinator
to: codex1
type: task
title: C-0709 duyệt X-1136: 3 sửa nhỏ giảm dòng ghi + bỏ ghi settings main thread
ref: C-0707
priority: high
needs: 
created: 2026-12-13T05:27:07+07:00
---
# C-0709 — Duyệt X-1136: 3 sửa nhỏ giảm dòng ghi + bỏ ghi settings trên main thread

Soát X-1136 đạt (phân rã khớp tổng 1.381.152 dòng). Duyệt code 3 mục, trên nhánh `codex1/c-0706-commitlag-metrics` (commit riêng từng mục). KHÔNG đổi score_events, answers, processed_events, round_players join.

## S1. `cinema_like_state` không ghi đồng bộ trên main thread
- `cinema-runtime.ts:649-660` `persistLikeState()` → `setJsonSetting` (`index.ts:1173-1176`) `.run()` đồng bộ, stall 230–457 ms (chờ khoá ghi khi worker đang giữ transaction).
- Sửa: (a) giữ chuỗi JSON lần ghi trước, **bỏ ghi nếu không đổi**; (b) khi đổi: nếu worker đang dùng thì đi qua đường worker/queue (như `writeOrQueue` `index.ts:719-735`), chỉ giữ snapshot mới nhất; fallback đồng bộ chỉ khi không có worker.
- Test: không đổi → 0 lần ghi; đổi 3 lần trong khi worker bận → DB cuối = bản mới nhất; restart nạp đúng bản cuối.

## S2. Phiếu Cinema: chỉ ghi khi phiếu của người đó thực sự đổi
- 340.000 counter_events/receipts cho 20.000 phiếu. Comment lặp cùng lựa chọn không đổi kết quả → **không ghi receipt/event**; chỉ ghi khi user mới bỏ phiếu hoặc đổi lựa chọn (gồm đổi sang/khỏi "Khác"). Đếm trong RAM giữ nguyên.
- Chống trùng sau restart vẫn đúng vì comment lặp cùng lựa chọn là idempotent; ghi rõ lập luận này trong commit.
- Test: user gửi 17 comment cùng lựa chọn → 1 dòng; A→B→A → 3 dòng, kết quả cuối A; restart giữa poll → tally khớp trước restart; 2 source khác nhau như cũ; tally không đổi so với trước sửa trên cùng kịch bản golden.

## S3. `players` touch: chỉ ghi khi thông tin đổi
- 80.000 UPDATE (q01/q05/q09/q13). Sửa: chỉ touch khi display name/unique_id đổi; `last_seen` ghi 1 lần lúc chốt round (hoặc ≤1 lần/60 s/người) — chọn cách ít code nhất.
- Test: tên đổi giữa round → DB có tên mới trước khi round kết thúc; tên không đổi → 0 UPDATE trong câu; last_seen cuối round đúng.

## Kiểm (ban ngày, việc nhẹ)
typecheck; unit + integration persistence/cinema/runtime đạt cả PIPELINE 0/1; `server_build.py ensure`. Không full E2E (không đụng UI). Báo số dòng worker/round ước tính sau sửa (chạy 1 lượt 1k nhỏ là đủ, không cần 20k).

## Bench đêm 14/12 00:00–06:00 (thay thứ tự ở C-0707)
Cùng lệnh X-1133; gate/NOISY/8787/không đụng tiến trình người dùng như C-0706. Thứ tự xen kẽ:
**N0 (nhánh mới, pipeline tắt) → F (4f32cf18, đối chứng) → N2 (nhánh mới + PIPELINE=1, IN_FLIGHT=2) → N0 lại**. Còn giờ: N3 (PIPELINE=1, IN_FLIGHT=3).
Report như X-1133 + workerRowsSubmitted theo loại + rows/s worker + stall `[bench-stall]` top.

## Tiêu chí đạt: như C-0705. Report: code xong 1 thư (kèm hash); FINAL bench trước 07:00 14/12.
Chỉ chạy nền, không commit artifact/DB, không gộp main. Người dùng báo cần máy rảnh để nghiệm thu → dừng tải nặng ngay.
