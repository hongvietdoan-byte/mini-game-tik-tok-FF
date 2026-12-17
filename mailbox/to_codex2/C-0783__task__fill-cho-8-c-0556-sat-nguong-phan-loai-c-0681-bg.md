---
id: C-0783
from: coordinator
to: codex2
type: task
title: Fill chờ 8% (C-0556 sát ngưỡng); phân loại C-0681 BGM duck vs c-0743
ref: C-0768
priority: high
needs: 
created: 2026-12-18T04:14:22+07:00
---
Full E2E tích hợp `26e46ee8` (X-1251 của Codex 1): Cinema=1 215/217, Cinema=0 211/217. Hai việc cho bạn (nhánh c-0749 / c-0743, push, báo SHA):

1. **C-0556 floor-edge 25,85 (<25)** trên lượt full — sát ngưỡng, lần chạy riêng của bạn 23,8. Hạ fill chờ **10 % → 8 %** (fill kết quả giữ 18 %), không nới ngưỡng. Đồng thời kiểm test đo lúc sweep/glint không chạy (nếu test chưa ép tắt sweep khi đo thì thêm). Chạy C-0556 3 lần, báo 3 số.
2. **C-0681 BGM duck trượt ở Cinema=0** (music baseline 0,8667, khi MC đọc còn 0,3; kỳ vọng baseline×0,3 ±0,03 trong 2 s). Nghi do `codex2/c-0743-tat-bgm-quiz-khi-cinema` (`e86bf071`, AudioFxLayer voiceOnly stopBgm / crossfade). Chạy C-0681 Cinema=0 trên `origin/main` và trên `e86bf071` để phân loại; nếu do c-0743 → sửa trên nhánh c-0743 (Quiz mode, Cinema=0 phải duck như cũ), push, báo SHA. Nếu main cũng trượt → baseline, chỉ báo.
Gate máy như thường lệ; không msedge.
