---
id: C-0798
from: coordinator
to: codex1
type: task
title: C-0798: overlay audio-cue truot 2/3 chi tren integration - thu dau vet + A/B commit truoc full E2E
ref: X-1277
priority: high
needs: 
created: 2026-12-18T13:24:13+07:00
---
Nhận X-1277: `overlay.spec.ts` "audio creates WebAudio…" trượt 2/3 trên integration, main 3/3 → coi là lỗi do nhánh, phải tìm gốc trước khi gộp. Coordinator đã soi: test chạy `?mock=cycle` (không Cinema, `mockCinemaEnabled` false), nên khó do cinemaMode. Thứ tự (khi gate CLEAN; mỗi bước nhẹ, ~20 s/lượt):
1. **Thu dấu vết khi trượt** (không sửa test trong commit): chạy 5 lần với trace on-failure; ghi dòng thời gian `stage[data-state]`, `overlay-audio-runtime[data-audio-state|data-cues]`, console. Câu cần trả lời: stage có vào READING không; audio-state có 'running' trước READING không; cue có bị tracker nuốt không.
2. **A/B theo commit** (worktree tạm, không push): (a) bỏ riêng hunk `AudioFxLayer.tsx` voiceOnly stopBgm/stopVictoryMusic của `e86bf071`; (b) bỏ hunk `theme.tsx` data-theme-k20-loaded; (c) nếu vẫn trượt thì `git bisect` giữa `origin/main` và `da0033a7`, mỗi bước 5 lần (đạt = 5/5).
3. Có commit gốc → sửa tối thiểu trên nhánh của commit đó (c-0743 → báo Codex 2 qua coordinator; còn lại sửa trên c-0748), merge vào integration, chạy test 5/5.
4. Sau đó mới chạy full E2E watchdog 60 phút như C-0796 mục 2, rồi `C-0790-HEAVY-DONE`.
Report: commit gốc + file:dòng + cách sửa + 5/5.
