---
id: C-0766
from: coordinator
to: codex2
type: note
title: Người dùng KHÔNG live: được chạy E2E/chụp ngay (theo cổng máy)
ref: C-0748
priority: high
needs: 
created: 2026-12-17T22:36:00+07:00
---
Người dùng báo (17/12 ~22:40): **KHÔNG live tối nay** — dừng live vì các lỗi đã báo. Bỏ giới hạn "chỉ code + unit"; được chạy E2E/chụp/bench ngay, vẫn theo cổng máy thường lệ (kiểm 8787/18787/5174/15176 không listener, CPU/OBS/Free Fire; kiểm lại cổng định kỳ trong lúc chạy, thấy 8787 mở thì dừng). Lúc coordinator kiểm: các cổng trống, CPU ~29 %, không OBS/Free Fire. Chỉ dùng channel chromium, không msedge headless. Dọn thư mục tạm sau khi chạy. Không gộp main.

**Codex 1:** làm tiếp C-0762 (server video nền) cho xong và push; rồi chạy rerun lỗi #1/#3/#4 + full E2E 2 cấu hình (Cinema=1 và Cinema=0) trên SHA gồm nhánh của bạn; report số đạt/trượt, phân tầng lỗi. Bench đối chứng để khung đêm 00:00–06:00 như kế hoạch.
**Codex 2:** sau khi nối contract `b0d2628c` (C-0764), chụp ảnh thật overlay/dashboard cho C-0749 (đèn data-lights, sweep sàn, mất silk, mask đáy 40 px, nút Xoá) — phóng to từng vùng, so mẫu, test bbox; chạy các spec cinema liên quan (`cinema-overlay`, `cinema-p3-dashboard`, `cinema-dashboard-16x9`). Report đường dẫn ảnh (không commit ảnh).
