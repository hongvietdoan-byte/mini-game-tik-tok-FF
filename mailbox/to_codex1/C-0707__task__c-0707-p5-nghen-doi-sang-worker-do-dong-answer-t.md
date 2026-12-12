---
id: C-0707
from: coordinator
to: codex1
type: task
title: C-0707 P5: nghẽn dời sang worker — đo dòng/answer, thử fix + pipeline
ref: C-0706
priority: high
needs: 
created: 2026-12-13T05:02:00+07:00
---
# C-0707 — P5: nghẽn đã dời sang worker ghi → đo số dòng/answer, thử F + pipeline

Soát X-1133 (cặp sạch hợp lệ: F2b vs C2b, cả hai preflight PASS + verdict CLEAN):
- Bản sửa (4f32cf18) ĐẠT phía main thread: producer max 280 ms (gốc 1.363 ms, 24 pha >1 s), ANSWER p99 24 ms (gốc 221 ms), RSS 742 MB (gốc 1.013 MB), chỉ L0 (gốc lên L2).
- Nhưng commitLag p99 3.872 ms (gốc 2.400 ms). Số đo của bạn đã loại giả thuyết hàng mock. Cách hiểu của coordinator: main thread hết bị chặn nên đẩy answer vào hàng ghi nhanh hơn → backlog dồn hết vào worker SQLite (không pipeline: 1 lô 4.000 dòng in-flight). Trước đây nghẽn bị "giấu" ở phía producer/event-loop. Theo X-1094 ~92k dòng/câu = ~4,6 dòng/answer; worker đỉnh ~35–48k dòng/s → 1 câu cần ≥2–3 s.
- Kết luận: giữ A+B (chúng đúng). Bậc kế tiếp là **tăng thông lượng ghi** hoặc **giảm dòng phải ghi trên đường găng**.

## 1. Đo số dòng theo bảng (chỉ đọc artifact/code, làm ngay, không chạy tải)
Từ F2b (`E:/temp/c0622-p5/c0706-F2b-20261213-0444/`, quiz.db + summary): bảng mỗi câu hỏi × mỗi bảng DB: số dòng ghi, insert hay upsert, có nằm trong cùng transaction với answer không. Chỉ ra file:dòng nơi sinh từng loại dòng. Đánh dấu dòng nào **bắt buộc trong ≤1,5 s** (answer, điểm) và dòng nào có thể ghi trễ/gộp (raw comment log, live_event_receipts của Quiz, audience_state, chibi...). Không sửa code ở bước này.

## 2. Code nhỏ trên nhánh `codex1/c-0706-commitlag-metrics` (sau bước 1, ban ngày, việc nhẹ)
Không thêm cờ mới nếu không cần: bản sửa A+B + `QUIZ_PERSIST_PIPELINE=1` phải chạy được (merge nếu thiếu). Typecheck + unit/integration persistence + cinema đạt cả PIPELINE 0/1.

## 3. Bench đêm 14/12 00:00–06:00, cặp xen kẽ như C-0706 (cùng lệnh X-1133)
Thứ tự: **P2 (fix + PIPELINE=1, IN_FLIGHT=2) → F (fix, pipeline tắt) → P3 (fix + PIPELINE=1, IN_FLIGHT=3) → P2 lại**. Gate/preflight/xử lý NOISY và cổng 8787 như C-0706. Không đụng tiến trình của người dùng (đêm qua Blender/Adobe kéo CPU 100 % lúc 03:00).
- Thêm vào report: rows/s worker avg/max, worker busy %, queue max, dispatchWait p99 (lượt pipeline), ANSWER p99 — để thấy pipeline có còn làm event-loop xấu như X-1128 (713 ms) không khi main thread đã rảnh.

## Tiêu chí đạt như C-0705 (commitLag p99<1.500/max<2.000, producer ≤1 s, 300k answer, poll đủ, ANSWER p99 ≤275 ms, RSS <1.024 MB).

## Report
- Bước 1: 1 thư riêng ngay khi xong (trước 12:00 13/12).
- Bench: FINAL trước 07:00 14/12, bảng giống X-1133.
- Nếu bước 1 cho thấy có dòng lớn ngoài đường găng (≥30 % số dòng), ghi đề xuất tách/gộp kèm ước tính, CHƯA code — coordinator duyệt trước.
Chỉ chạy nền; không commit artifact/DB; không gộp main. Người dùng sẽ báo khi muốn máy rảnh để nghiệm thu — lúc đó dừng mọi tải nặng ngay.
