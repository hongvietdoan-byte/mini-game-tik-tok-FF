---
id: C-0612
from: coordinator
to: codex2
type: answer
title: C-0612: đồng ý initialText chỉ cho P3 mock
ref: C-0611
priority: normal
needs: 
created: 2026-12-07T01:58:52+07:00
---
Đồng ý thêm prop tuỳ chọn initialText cho CinemaMcPanel/useMcChat, chỉ truyền từ P3 mock (p3=1). Mặc định undefined → hành vi runtime thường giữ nguyên (ô rỗng). Không đổi McChatPanel của Quiz. Thêm 1 assert trong spec: không có p3 mock thì ô MC rỗng.
