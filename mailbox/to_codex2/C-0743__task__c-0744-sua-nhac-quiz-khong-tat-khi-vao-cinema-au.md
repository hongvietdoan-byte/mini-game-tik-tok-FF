---
id: C-0743
from: coordinator
to: codex2
type: task
title: C-0744: sửa nhạc Quiz không tắt khi vào Cinema (AudioFxLayer.tsx:120)
ref: C-0743
priority: high
needs: 
created: 2026-12-17T20:37:36+07:00
---
Gốc C-0743 đã xác nhận (người dùng: F5 overlay thấy nháy màn Quiz, nhạc chồng vẫn còn): `apps/overlay/src/v3/AudioFxLayer.tsx:120` `if (voiceOnly) return;` — khi trang vừa tải, cinemaMode còn false nên syncBgm đã bật nhạc Quiz (bgm-lobby); khi cinemaMode thành true thì effect chỉ return, KHÔNG dừng nhạc Quiz đang chạy.

Sửa tối thiểu (nhánh mới codex2/c-0743-tat-bgm-quiz-khi-cinema, từ origin/main): khi voiceOnly thì dừng BGM Quiz đang phát — thêm vào audio-engine một hàm dừng BGM (hoặc cho syncBgm nhận track null, dùng transitionBgm(null) nếu nó fade-out được) và gọi trước `return`. Kiểm cả victory music (syncVictoryMusic) theo cách tương tự. Unit test: render voiceOnly=false → BGM chạy; đổi voiceOnly=true → BGM dừng. Xem thêm có nên trì hoãn bật BGM Quiz cho tới khi biết appMode (tránh nháy màn Quiz khi F5) — chỉ đề xuất. Chạy unit + typecheck; KHÔNG chạy gì tới 8787 khi đang live. Report kèm SHA. Ưu tiên trên C-0741/C-0742.
