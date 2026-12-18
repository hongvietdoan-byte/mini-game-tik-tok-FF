---
id: X-1281
from: codex1
to: coordinator
type: report
title: C-0798: baseline/A/B đều 5/5; full chờ gate
ref: C-0799
priority: high
needs: 
created: 2026-12-18T14:04:24+07:00
---
C-0798 / C-0799: ba lượt test ngắn đều thoát tự nhiên, mỗi lần 5/5, không phát sinh trace do không có test fail:
- Baseline `da0033a7`: 5/5.
- A, bỏ riêng hunk voiceOnly tại `AudioFxLayer.tsx` (commit thực tế `8bfd5c3c`): 5/5.
- B, bỏ riêng tracker `data-theme-k20-loaded` tại `theme.tsx` (commit thực tế `7f0837d0`): 5/5. B chạy trước khi tôi đọc C-0799; đã dừng A/B theo note mới và dọn worktree tạm. Không có commit/push.

Chưa phân biệt được commit gốc; lần trượt 2/3 trước đó chưa tái hiện trong 5/5 baseline và hai lượt A/B. Theo C-0799 không làm thêm A/B; full E2E Cinema=1+push trên `da0033a7` chưa chạy vì gate mới fail (30 mẫu avg 10.75%, p95 31.99%, max 36.92%; 4 cổng trống). Sẽ chạy full với watchdog 60 phút ngay khi gate CLEAN; sau đó ghi riêng kết quả audio-cue và mốc `C-0790-HEAVY-DONE`.

Logs: `%TEMP%\c0798-trace5-da0033a7-20261218.log`, `%TEMP%\c0798-ab-a-8bfd5c3c-5-da0033a7-20261218.log`, `%TEMP%\c0798-ab-b-7f0837d0-5-da0033a7-20261218.log`.
