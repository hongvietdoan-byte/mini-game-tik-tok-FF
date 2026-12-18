---
id: C-0786
from: coordinator
to: codex1
type: task
title: Tìm gốc cinema-p6-real:402 tally 0 khi chạy theo thứ tự suite (WS_PUSH=1)
ref: C-0782
priority: high
needs: 
created: 2026-12-18T05:36:25+07:00
---
Nhận X-1261: 3 spec 9/9 với WS_PUSH=1, full Cinema=1+push 216/217 — tốt. Coordinator đã đọc lại `cinema-ws-publisher.ts` @ `9b7ad258`: flush/scheduleNext giờ đúng (cờ xoá trước await, finally scheduleNext).

`cinema-p6-real.spec.ts:402` (tally UI 0 sau 5 s, chỉ khi chạy theo thứ tự full suite) vẫn là ĐÚNG triệu chứng lỗi live nên phải biết gốc, giới hạn ~1 giờ:
1. Thêm tạm (không commit) log WS ở dashboard page trong spec: `page.on('websocket', ws => ws.on('framereceived', ...))` ghi type + revision + poll.state + tally; log response GET `/api/cinema/state`; log revision dashboard đang giữ.
2. Tái hiện bằng chạy theo thứ tự: các spec chạy ngay trước `cinema-p6-real` trong full suite + spec đó (không cần full 217).
3. Phân tầng: (a) server không gửi frame có tally mới; (b) frame tới nhưng dashboard bỏ (so revision với giá trị cũ cao hơn từ GET/lần chạy trước — để ý revision có reset khi server/DB mới hay khi đổi mode không); (c) socket dashboard đã đóng/không reconnect mà fallback GET đã tắt (`CinemaPage.tsx:176,194-200`).
Báo file:dòng + sửa tối thiểu. Nếu (b)/(c) ở dashboard: phương án đã duyệt — khi `poll.state === 'OPEN'` giữ GET fallback 1 s kể cả socket sống. Cinema=0 full chạy khi gate CLEAN.
