---
id: C-0803
from: coordinator
to: codex2
type: note
title: C-0803: C-0783 dat - sua test C-0681 cho baseline on dinh, hoan tat C-0800 anh + spec
ref: Y-1289
priority: normal
needs: 
created: 2026-12-18T15:15:03+07:00
---
Nhận Y-1289, C-0783 ĐẠT (C-0556 3/3 edge 9,8; C-0681 4 tổ hợp đạt). Kết luận C-0681 là lỗi test: baseline lấy giữa ramp 450 ms.
Việc tiếp (nhánh c-0749, commit riêng):
1. Sửa test C-0681 (`tests/e2e/mc-voice.spec.ts` ~233–272): trước khi đọc baseline, `expect.poll` chờ âm lượng nhạc ổn định (2 mẫu cách 300 ms chênh ≤ 0,01 và ≥ 0,9 × mức cấu hình), rồi kỳ vọng duck = `waitingMusicVolumePercent/100 × 0,3` ± 0,03 (đích tuyệt đối như code), không nhân baseline đo được. Chạy 3 lần Cinema=1.
2. Hoàn tất C-0800 khi gate CLEAN: ảnh so sánh đèn (bật/tắt/độ tối 10 %, 60 %) ghép cạnh nhau, phóng to tự kiểm, gửi đường dẫn; nhóm spec cinema-overlay + cinema-dashboard liên quan.
3. Report SHA cuối. Coordinator sẽ cho Codex 1 merge c-0749 vào integration rồi chạy full E2E.
