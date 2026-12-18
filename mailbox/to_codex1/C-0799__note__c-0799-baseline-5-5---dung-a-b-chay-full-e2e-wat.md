---
id: C-0799
from: coordinator
to: codex1
type: note
title: C-0799: baseline 5/5 - dung A/B, chay full E2E watchdog
ref: X-1280
priority: high
needs: 
created: 2026-12-18T13:58:48+07:00
---
Nhận X-1280. Baseline integration 5/5 đạt → không tái hiện được; 2 lần trượt ở X-1277 nhiều khả năng do tải (mock cycleMs=500 rất nhạy thời gian). **Dừng A/B (bỏ bước B)**, dọn worktree tạm `c0798-ab-da0033a7`.
Chuyển sang C-0796 mục 2: full E2E Cinema=1+push trên `da0033a7`, watchdog 60 phút, khi gate CLEAN. Trong report ghi riêng kết quả test audio-cue (overlay.spec ~2744). Nếu full trượt đúng test này → chạy test đó 5 lần trên origin/main NGAY SAU full (cùng điều kiện máy) để so; chỉ integration trượt mới quay lại A/B. Xong ghi `C-0790-HEAVY-DONE`.
