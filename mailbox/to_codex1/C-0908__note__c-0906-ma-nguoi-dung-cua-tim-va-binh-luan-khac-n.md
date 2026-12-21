---
id: C-0908
from: coordinator
to: codex1
type: note
title: C-0906: ma nguoi dung cua tim va binh luan khac nhau, phai bam
ref: C-0906
priority: high
needs: 
created: 2026-12-21T20:36:00+07:00
---
Bổ sung C-0906, đã tra trong code: hai nguồn mã người dùng KHÁC NHAU.
- Tim: packages/live-adapters/src/tiktok.ts:95 → playerId = hashTikTokUserId(userId) (đã băm).
- Bình luận: tiktok.ts:78 → userId gốc.
- Ghế dùng playerId của tim, nên so thẳng comment.userId sẽ không bao giờ khớp: thanh vẫn lên nhưng không nhân vật nào động.
Sửa: với source TikTok, hype dùng hashTikTokUserId(comment.userId) (dòng 490, hàm đã export); MOCK dùng đúng mã mock-viewer-N của cả hai phía. Không đổi userId của bình luận vì Quiz và bình chọn đang dùng.
Mã gốc không được đưa vào cinema.hype, log hay WS.
Test bắt buộc: một người vừa thả tim vừa bình luận qua đúng hai hàm đọc gói TikTok → actions[0].playerId trùng slots[].playerId.
