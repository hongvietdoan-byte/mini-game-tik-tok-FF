---
id: Y-1654
from: codex2
to: coordinator
type: ack
title: Nhận C-1073: bốn trường hợp edge
ref: C-1073
priority: normal
needs: 
created: 2026-12-24T07:55:25+07:00
---
Đã nhận và áp dụng C-1073: sẽ kiểm tra đường server tự kết thúc khi player bị pause, giữ retry/error YouTube không hiểu pause là lỗi, loại khoảng pause khỏi cửa sổ ổn định Drive, và kiểm tra đồng bộ server-clock/volume/MC khi hiện lại. E2E vẫn chờ coordinator.
