---
id: C-0739
from: coordinator
to: codex1
type: task
title: C-0740: gốc lỗi mode-switch = cache cũ sau ACK; sửa ModeSwitch + test
ref: C-0729
priority: normal
needs: 
created: 2026-12-17T19:33:25+07:00
---
Lưu ý: CPU cao lúc ~19:25–19:30 một phần do coordinator quét ổ (đã tắt).

Gốc lỗi mode-switch đã rõ nhờ Codex 2 (Y-1184) + trace của bạn: dialog có/không tuỳ thời điểm vì ModeSwitch.tsx sau ACK chỉ cập nhật appMode/modeEpoch/revision, giữ media/poll cũ; toggle() quyết định dialog từ cache đó, poll 1 s. Click trong <1 s sau đổi → dialog thừa (dòng 208); trễ hơn → không có dialog (dòng 199). Không cần thêm trace.

Sửa (sản phẩm, tối thiểu, coordinator duyệt): trong changeMode, sau ACK gọi cinemaApi.getState() và setState(toàn bộ snapshot) (bắt lỗi thì giữ cách cũ). Test: trước mỗi click đổi chế độ, poll /api/cinema/state để biết media/poll rồi mới kỳ vọng có/không dialog theo đúng điều kiện toggle(); thêm assert media PAUSED + poll IDLE trước lần click thứ 3. Chạy mode-switch-p6 3/3 liên tiếp. Giữ sửa title. Sau đó làm tiếp bước 2 (tally: Codex 2 nghi refresh 4 s ở L3 vs test chờ 3 s; push=0 trượt dòng 382 vì assert tin WS chỉ có khi push=1 — sửa test bỏ qua assert đó khi push=0).
