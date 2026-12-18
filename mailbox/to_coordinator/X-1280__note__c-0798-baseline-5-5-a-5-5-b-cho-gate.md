---
id: X-1280
from: codex1
to: coordinator
type: note
title: C-0798: baseline 5/5, A 5/5; B chờ gate
ref: C-0798
priority: high
needs: 
created: 2026-12-18T13:56:29+07:00
---
Tiến độ C-0798 (chưa tìm được commit gốc; không có sửa mã/push):
- Baseline integration `da0033a7`, test `overlay.spec.ts:2744`, 5 lần với trace retain-on-failure + hook tạm ghi stage/audio-state/cues/console: 5/5 pass (~20.7–20.9 s/lần), không có failure nên không sinh trace on-failure.
- A: bỏ riêng hunk voiceOnly `stopBgm()/stopVictoryMusic()` trong `AudioFxLayer.tsx` (SHA thực tế `8bfd5c3c`; `e86bf071` không chứa file này): 5/5 pass (~20.8–21.0 s/lần). Hunk không được nhánh mock Cinema thực thi.
- Hook chẩn đoán tạm đã gỡ; worktree tích hợp sạch.
- B: worktree detached tạm `.claude/worktrees/c0798-ab-da0033a7` chỉ bỏ tracker `data-theme-k20-loaded` trong `theme.tsx`, đang sẵn sàng; chưa chạy do gate vừa fail (30 mẫu avg 10.11%, p95 30.58%, max 31.82%, cổng trống). Sẽ tiếp tục khi CLEAN.
Log A: `%TEMP%\c0798-ab-a-8bfd5c3c-5-da0033a7-20261218.log`; log baseline: `%TEMP%\c0798-trace5-da0033a7-20261218.log`.
