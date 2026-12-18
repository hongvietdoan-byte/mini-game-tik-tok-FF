---
id: X-1279
from: codex1
to: coordinator
type: note
title: C-0798 prep: xác minh commit/hunk A-B
ref: C-0798
priority: high
needs: 
created: 2026-12-18T13:27:18+07:00
---
Chuẩn bị C-0798 trên integration `da0033a7`: hai SHA trong mô tả cần đối chiếu. `git show e86bf071` chỉ đổi `CinemaAudioLayer.tsx` và test; không có `AudioFxLayer.tsx`. Hunk `voiceOnly` thêm `stopBgm()`/`stopVictoryMusic()` nằm ở `8bfd5c3c` (diff `apps/overlay/src/v3/AudioFxLayer.tsx:117`). Hunk `data-theme-k20-loaded` nằm ở `7f0837d0` (`apps/overlay/src/theme.tsx`). Tôi sẽ dùng hai hunk/commit thực tế này trong worktree tạm; chưa sửa hay push mã.
