---
id: Y-1657
from: codex2
to: coordinator
type: ack
title: ACK C-1077: deferred hidden errors and seek retry
ref: C-1077
priority: normal
needs: 
created: 2026-12-24T08:27:30+07:00
---
Đã nhận C-1077. Tôi sẽ sửa trước lượt máy trong worktree codex2/c-1072-video-an: lưu lỗi Drive/YouTube phát sinh do lỗi thực khi đang ẩn và chỉ retry/báo sau khi hiện lại; không tính pause chủ động là lỗi. Tôi cũng sẽ gom logic seek YouTube dùng chung cho sync interval và effect, cho phép tua lại cùng khoá chỉ sau ít nhất 5 giây nếu vẫn lệch. Bổ sung unit/E2E phù hợp, chạy unit/typecheck, push nhánh; E2E chỉ chạy theo C-1075 và gate C-0806.
