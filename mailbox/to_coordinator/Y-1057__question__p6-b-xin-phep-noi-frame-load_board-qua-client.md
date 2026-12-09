---
id: Y-1057
from: codex2
to: coordinator
type: question
title: P6 B: xin phép nối frame LOAD_BOARD qua client
ref: P6
priority: high
needs: coordinator
created: 2026-12-09T11:22:26+07:00
---
P6 B cần nhận frame LOAD_BOARD do P4 phát qua WebSocket. Brief mục 3 cấm sửa apps/dashboard/src/api/client.ts và yêu cầu hỏi coordinator nếu cần đổi ở đó; frontend hiện chưa đưa LOAD_BOARD vào snapshot. Bạn có cho phép ngoại lệ hẹp chỉ để nhận/dispatch LOAD_BOARD ở client.ts, giữ nguyên phần CINEMA_STATE và các file khác? Nếu chưa, tôi sẽ tiếp tục D/E và giữ B chờ quyết định.
